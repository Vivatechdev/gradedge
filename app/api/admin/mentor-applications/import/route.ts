import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { requireAdminApi } from "@/lib/mentor-onboarding/admin-auth";
import { sendEmail, renderBrandedLayout } from "@/lib/email";

interface InviteRow {
  email: string;
  full_name: string;
  country?: string;
  disciplines?: string[];
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const rows: InviteRow[] = Array.isArray(body?.rows) ? body.rows : [];
  const preApprovedSteps: string[] = Array.isArray(body?.preApprovedSteps)
    ? body.preApprovedSteps.map(String)
    : [];
  const preApprovedReason = String(body?.preApprovedReason || "").trim();

  if (rows.length === 0 || rows.length > 200) {
    return NextResponse.json(
      { error: "Provide between 1 and 200 mentor invite rows." },
      { status: 400 }
    );
  }

  const adminSb = createServiceRoleClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://getgradedge.com";
  const { data: tpl } = await adminSb
    .from("mentor_email_templates")
    .select("subject, body_html")
    .eq("template_key", "mentor_invited")
    .maybeSingle();

  const created: Array<{ email: string; applicationId: string; inviteLink: string }> = [];
  const errors: Array<{ email: string; error: string }> = [];

  for (const row of rows) {
    const email = String(row.email || "").trim().toLowerCase();
    const fullName = String(row.full_name || "").trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push({ email: email || "(blank)", error: "Invalid email address" });
      continue;
    }

    // Find or create user account for invite
    let userId: string | null = null;
    const { data: existingProfile } = await adminSb
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    if (existingProfile) {
      userId = existingProfile.id;
    } else {
      const { data: newUser, error: createUserErr } = await adminSb.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { full_name: fullName || email.split("@")[0] },
      });
      if (createUserErr || !newUser.user) {
        errors.push({ email, error: createUserErr?.message || "Could not create user" });
        continue;
      }
      userId = newUser.user.id;
      await adminSb
        .from("profiles")
        .upsert({ id: userId, email, full_name: fullName || email.split("@")[0], role: "student" });
    }

    await adminSb
      .from("user_roles")
      .upsert({ user_id: userId, role: "applicant" }, { onConflict: "user_id,role" });

    const inviteToken = crypto.randomBytes(20).toString("hex");
    const initialStatus = preApprovedSteps.includes("shortlisted") ? "shortlisted" : "draft";

    const { data: app, error: insertErr } = await adminSb
      .from("mentor_applications")
      .insert({
        user_id: userId,
        status: initialStatus,
        primary_email: email,
        full_name: fullName,
        display_first_name: fullName.split(" ")[0] || "",
        country: row.country || "",
        disciplines: Array.isArray(row.disciplines) ? row.disciplines : [],
        invite_token: inviteToken,
        invited_by: auth.user.id,
        pre_approved_steps: preApprovedSteps,
        pre_approved_reason: preApprovedReason || null,
      })
      .select("id")
      .single();

    if (insertErr || !app) {
      errors.push({ email, error: insertErr?.message || "Failed to create application" });
      continue;
    }

    const inviteLink = `${siteUrl}/mentor-apply?invite=${inviteToken}`;

    await adminSb.from("application_events").insert({
      application_id: app.id,
      actor_id: auth.user.id,
      event_type: "invited_by_admin",
      details: { preApprovedSteps, preApprovedReason: preApprovedReason || null },
    });

    const subject = (tpl?.subject || "Invitation to join GradEdge as an Academic Mentor").replace(
      /\{\{name\}\}/g,
      fullName || "Scholar"
    );
    const bodyHtml = (
      tpl?.body_html ||
      "<p>Dear {{name}},</p><p>You have been invited to join GradEdge as an Academic Mentor: {{invite_link}}</p>"
    )
      .replace(/\{\{name\}\}/g, fullName || "Scholar")
      .replace(/\{\{invite_link\}\}/g, `<a href="${inviteLink}">${inviteLink}</a>`);

    const rendered = renderBrandedLayout({
      title: subject,
      headline: subject,
      bodyHtml: `${bodyHtml}<p><a href="${inviteLink}">Accept Invite and Continue</a></p>`,
      reason: "You are receiving this email because you were invited to apply as a GradEdge mentor.",
    });

    const emailRes = await sendEmail({ to: email, subject, html: rendered.html, text: rendered.text });
    await adminSb.from("email_log").insert({
      recipient: email,
      template_key: "mentor_invited",
      subject,
      status: emailRes.success ? (emailRes.mocked ? "mocked" : "sent") : "failed",
      related_entity: "mentor_application",
      related_id: app.id,
    });

    created.push({ email, applicationId: app.id, inviteLink });
  }

  return NextResponse.json({ ok: true, created, errors });
}

