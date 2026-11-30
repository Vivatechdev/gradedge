import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, isSuperAdminProfile } from "@/lib/auth/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { sendEmail } from "@/lib/email";
import { renderBrandedLayout } from "@/lib/email/layout";

const AddAdminSchema = z.object({
  full_name: z.string().trim().min(2, "Full name must be at least 2 characters.").max(120),
  email: z.string().trim().email("Please enter a valid email address.").toLowerCase(),
});

const UpdateAdminSchema = z.object({
  targetUserId: z.string().uuid("Invalid administrator ID."),
  action: z.enum(["suspend", "activate", "remove"]),
});

export async function GET() {
  try {
    const { user, profile } = await requireRole("admin");
    const supabase = createServiceRoleClient();

    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, email, role, status, created_at")
      .eq("role", "admin")
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const admins = (data || []).map((row: any) => ({
      id: row.id,
      full_name: row.full_name,
      email: row.email,
      status: row.status,
      created_at: row.created_at,
      is_super_admin: isSuperAdminProfile(row),
    }));

    return NextResponse.json({
      admins,
      isSuperAdmin: isSuperAdminProfile(profile),
      currentUserId: user.id,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Unauthorized" }, { status: 401 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, profile } = await requireRole("admin");
    if (!isSuperAdminProfile(profile)) {
      return NextResponse.json(
        { error: "Only the Super Admin can add platform administrators." },
        { status: 403 }
      );
    }

    const json = await request.json();
    const parsed = AddAdminSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input." },
        { status: 400 }
      );
    }

    const { full_name, email } = parsed.data;
    const adminSupabase = createServiceRoleClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://getgradedge.com";
    const nowIso = new Date().toISOString();

    // Check if user already exists in profiles or auth.users
    let targetUserId: string | null = null;
    const { data: existingProfile } = await adminSupabase
      .from("profiles")
      .select("id, role, email")
      .eq("email", email)
      .maybeSingle();

    if (existingProfile?.id) {
      if (isSuperAdminProfile(existingProfile)) {
        return NextResponse.json(
          { error: "This account is already the Super Admin." },
          { status: 400 }
        );
      }
      targetUserId = existingProfile.id;
    } else {
      // Create auth user (email confirmed so they can immediately set password via recovery link)
      const { data: created, error: createErr } = await adminSupabase.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: {
          full_name,
          role: "admin",
        },
      });

      if (createErr) {
        // If user exists in auth.users without a profile row, look up by listing
        const { data: listData } = await adminSupabase.auth.admin.listUsers({ perPage: 200 });
        const matched = listData?.users?.find(
          (u: any) => u.email?.toLowerCase() === email.toLowerCase()
        );
        if (!matched) {
          return NextResponse.json(
            { error: createErr.message || "Failed to create administrator account." },
            { status: 400 }
          );
        }
        targetUserId = matched.id;
      } else {
        targetUserId = created.user.id;
      }
    }

    if (!targetUserId) {
      return NextResponse.json({ error: "Could not resolve administrator user ID." }, { status: 500 });
    }

    const { error: upsertErr } = await adminSupabase.from("profiles").upsert(
      {
        id: targetUserId,
        role: "admin",
        full_name,
        email,
        institution: "GradEdge Administration",
        study_level: "Admin",
        field_of_study: "Platform Operations",
        timezone: "UTC",
        marketing_opt_in: false,
        terms_accepted_at: nowIso,
        terms_version: "1.0",
        profile_completed_at: nowIso,
        status: "active",
      },
      { onConflict: "id" }
    );

    if (upsertErr) {
      return NextResponse.json({ error: upsertErr.message }, { status: 500 });
    }

    // Generate password setup / sign-in link and send branded email
    let inviteSent = false;
    const { data: linkData } = await adminSupabase.auth.admin.generateLink({
      type: "recovery",
      email,
    });

    const hashedToken = linkData?.properties?.hashed_token;
    if (hashedToken) {
      const setupUrl = `${siteUrl}/api/auth/callback?token_hash=${encodeURIComponent(
        hashedToken
      )}&type=recovery&next=/reset-password`;

      const { html, text } = renderBrandedLayout({
        title: "GradEdge Administrator Access Granted",
        previewText: "You have been added as a platform administrator on GradEdge.",
        reason: "The Super Admin granted your account administrator privileges on GradEdge.",
        bodyHtml: `
          <h2 style="margin: 0 0 16px 0; font-family: Georgia, serif; font-size: 20px; color: #14263F;">
            Welcome to the GradEdge Admin Team, ${full_name.replace(/[<>&"']/g, "")}
          </h2>
          <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.6; color: #333333;">
            You have been granted <strong>Platform Administrator</strong> access on GradEdge Academic Solutions.
          </p>
          <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.6; color: #333333;">
            Click the button below to set your password and sign in to the Admin Operations Hub:
          </p>
          <div style="text-align: center; margin: 28px 0;">
            <a href="${setupUrl}" style="display: inline-block; background-color: #14263F; color: #FFFFFF; padding: 14px 28px; text-decoration: none; border-radius: 3px; font-weight: 600; font-size: 14px;">
              Set Password and Access Admin Portal
            </a>
          </div>
          <p style="margin: 0; font-size: 12px; color: #666666;">
            If the button does not work, copy and paste this link into your browser:<br />
            <a href="${setupUrl}" style="color: #14263F; word-break: break-all;">${setupUrl}</a>
          </p>
        `,
      });

      const emailRes = await sendEmail({
        to: email,
        subject: "You have been added as a GradEdge Administrator",
        html,
        text,
      });
      inviteSent = emailRes.success;
    }

    // Best-effort audit log
    await adminSupabase
      .from("audit_logs")
      .insert({
        actor_id: user.id,
        action: "admin_added",
        target_type: "profile",
        target_id: targetUserId,
        metadata: { email, full_name },
      })
      .then(() => undefined, () => undefined);

    return NextResponse.json({
      success: true,
      inviteSent,
      admin: {
        id: targetUserId,
        full_name,
        email,
        status: "active",
        is_super_admin: false,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to add administrator." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { user, profile } = await requireRole("admin");
    if (!isSuperAdminProfile(profile)) {
      return NextResponse.json(
        { error: "Only the Super Admin can manage platform administrators." },
        { status: 403 }
      );
    }

    const json = await request.json();
    const parsed = UpdateAdminSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request." },
        { status: 400 }
      );
    }

    const { targetUserId, action } = parsed.data;
    if (targetUserId === user.id) {
      return NextResponse.json(
        { error: "You cannot suspend or remove your own Super Admin account." },
        { status: 400 }
      );
    }

    const adminSupabase = createServiceRoleClient();
    const { data: targetProfile } = await adminSupabase
      .from("profiles")
      .select("id, role, email")
      .eq("id", targetUserId)
      .maybeSingle();

    if (!targetProfile) {
      return NextResponse.json({ error: "Administrator not found." }, { status: 404 });
    }

    if (isSuperAdminProfile(targetProfile)) {
      return NextResponse.json(
        { error: "The Super Admin account cannot be modified." },
        { status: 400 }
      );
    }

    const updatePayload =
      action === "remove"
        ? { role: "student", status: "active" }
        : action === "suspend"
        ? { status: "suspended" }
        : { status: "active" };

    const { error: updateErr } = await adminSupabase
      .from("profiles")
      .update(updatePayload)
      .eq("id", targetUserId);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    await adminSupabase
      .from("audit_logs")
      .insert({
        actor_id: user.id,
        action: `admin_${action}`,
        target_type: "profile",
        target_id: targetUserId,
        metadata: { email: targetProfile.email },
      })
      .then(() => undefined, () => undefined);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to update administrator." },
      { status: 500 }
    );
  }
}
