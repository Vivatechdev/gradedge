import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { consumeRateLimit } from "@/lib/auth/server";
import { isVerifiedUser } from "@/lib/auth/redirects";
import { getCaptchaAdapter } from "@/lib/adapters/captcha";
import { sendEmail } from "@/lib/email";
import { renderBrandedLayout } from "@/lib/email/layout";
import { SubmitApplicationSchema } from "@/lib/mentor-apply/validators";

export async function POST(request: NextRequest) {
  try {
    const authClient = await createClient();
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    if (!isVerifiedUser(user)) {
      return NextResponse.json(
        { error: "Please verify your account email before submitting your application." },
        { status: 403 }
      );
    }

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous";
    const rl = await consumeRateLimit("mentor_apply_submit", `${ip}_${user.id}`, 5, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many submission attempts. Please wait 15 minutes." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = SubmitApplicationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Please complete all required fields.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const d = parsed.data;

    // 1. Verify CAPTCHA via adapter
    const captchaRes = await getCaptchaAdapter().verify(d.captcha_token, ip);
    if (!captchaRes.success) {
      return NextResponse.json(
        { error: captchaRes.error || "CAPTCHA verification failed." },
        { status: 400 }
      );
    }

    const supabase = createServiceRoleClient();

    // 2. Enforce one active application & reapply_after window
    const { data: existingApps } = await supabase
      .from("mentor_applications")
      .select("id, status, reapply_after")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    const activeNonDraft = (existingApps ?? []).find(
      (a: any) => !["draft", "declined", "withdrawn"].includes(a.status)
    );
    if (activeNonDraft) {
      return NextResponse.json(
        { error: "You already have an active mentor application." },
        { status: 409 }
      );
    }

    const declinedBlocked = (existingApps ?? []).find(
      (a: any) =>
        a.status === "declined" &&
        a.reapply_after &&
        new Date(a.reapply_after) > new Date()
    );
    if (declinedBlocked) {
      return NextResponse.json(
        {
          error: `You may reapply after ${new Date(declinedBlocked.reapply_after).toLocaleDateString()}.`,
        },
        { status: 403 }
      );
    }

    const draft = (existingApps ?? []).find((a: any) => a.status === "draft");
    if (!draft) {
      return NextResponse.json(
        { error: "Draft application not found. Please save your progress first." },
        { status: 400 }
      );
    }

    // 3. Verify required documents (degree_certificate and cv) are uploaded
    const { data: docs } = await supabase
      .from("application_documents")
      .select("type")
      .eq("application_id", draft.id);

    const docTypes = new Set((docs ?? []).map((doc: any) => doc.type));
    if (!docTypes.has("degree_certificate")) {
      return NextResponse.json(
        { error: "Please upload your degree certificate or transcript in Step 3." },
        { status: 400 }
      );
    }
    if (!docTypes.has("cv")) {
      return NextResponse.json(
        { error: "Please upload your CV in Step 5." },
        { status: 400 }
      );
    }

    // 4. Duplicate detection across other users -> application_flags
    const { data: otherApps } = await supabase
      .from("mentor_applications")
      .select("id, primary_email, phone, full_name, highest_degree")
      .neq("user_id", user.id)
      .neq("status", "withdrawn");

    const flags: Array<{ flag_type: string; reason: string; matched_application_id: string }> = [];
    for (const other of otherApps ?? []) {
      if (other.primary_email && other.primary_email.toLowerCase() === d.primary_email.toLowerCase()) {
        flags.push({
          flag_type: "duplicate_email",
          reason: `Matches primary_email (${d.primary_email}) on application ${other.id}`,
          matched_application_id: other.id,
        });
      }
      if (other.phone && d.phone && other.phone.replace(/\D/g, "") === d.phone.replace(/\D/g, "")) {
        flags.push({
          flag_type: "duplicate_phone",
          reason: `Matches phone number on application ${other.id}`,
          matched_application_id: other.id,
        });
      }
      if (
        other.full_name &&
        other.highest_degree &&
        other.full_name.toLowerCase() === d.full_name.toLowerCase() &&
        other.highest_degree.toLowerCase() === d.highest_degree.toLowerCase()
      ) {
        flags.push({
          flag_type: "duplicate_name_degree",
          reason: `Matches full_name + highest_degree on application ${other.id}`,
          matched_application_id: other.id,
        });
      }
    }

    if (flags.length > 0) {
      await supabase.from("application_flags").insert(
        flags.map((f) => ({
          application_id: draft.id,
          ...f,
        }))
      );
    }

    // 5. Persist final submission fields
    const nowIso = new Date().toISOString();
    const { error: updateErr } = await supabase
      .from("mentor_applications")
      .update({
        status: "submitted",
        current_step: 9,
        primary_email: d.primary_email,
        secondary_email: d.secondary_email || null,
        academic_email: d.academic_email || null,
        full_name: d.full_name,
        display_first_name: d.display_first_name,
        phone: d.phone,
        country: d.country,
        timezone: d.timezone,
        languages: d.languages,
        highest_degree: d.highest_degree,
        field: d.field,
        institution: d.institution,
        institution_country: d.institution_country,
        degree_year: d.degree_year,
        current_role: d.current_role,
        employer: d.employer,
        profile_links: d.profile_links,
        disciplines: d.disciplines,
        sub_fields: d.sub_fields,
        methods: d.methods,
        software: d.software,
        study_levels: d.study_levels,
        services_offered: d.services_offered,
        supervision_years: d.supervision_years,
        students_mentored_range: d.students_mentored_range,
        publications_range: d.publications_range,
        publication_links: d.publication_links,
        editing_coaching_experience: d.editing_coaching_experience,
        weekly_hours: d.weekly_hours,
        max_students: d.max_students,
        preferred_times: d.preferred_times,
        start_date: d.start_date,
        feedback_turnaround_commitment: d.feedback_turnaround_commitment,
        conflict_institutions: d.conflict_institutions,
        declaration_truthful: d.declaration_truthful,
        declaration_id_consent: d.declaration_id_consent,
        declaration_code_of_conduct: d.declaration_code_of_conduct,
        signature_name: d.signature_name,
        submitted_at: nowIso,
      })
      .eq("id", draft.id)
      .eq("user_id", user.id);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    // Save final answers and referees (NEVER email referees)
    for (const [question_key, answer_text] of Object.entries(d.answers)) {
      await supabase.from("application_answers").upsert(
        { application_id: draft.id, question_key, answer_text },
        { onConflict: "application_id,question_key" }
      );
    }

    await supabase.from("application_referees").delete().eq("application_id", draft.id);
    await supabase.from("application_referees").insert(
      d.referees.map((r) => ({
        application_id: draft.id,
        name: r.name,
        role: r.role,
        institution: r.institution,
        relationship: r.relationship,
        contact: r.contact || null,
      }))
    );

    await supabase
      .from("user_roles")
      .upsert({ user_id: user.id, role: "applicant" }, { onConflict: "user_id,role" });

    await supabase.from("application_events").insert({
      application_id: draft.id,
      actor_id: user.id,
      event_type: "application_submitted",
      details: { flagCount: flags.length },
    });

    // 6. Send confirmation email ONLY to the applicant (never to referees)
    const { html, text } = renderBrandedLayout({
      title: "Mentor Application Received",
      bodyHtml: `<p>Dear ${d.display_first_name},</p>
        <p>Thank you for submitting your GradEdge mentor application. Our academic team will review your qualifications, scenario responses, and documents.</p>
        <p>You can view your application status anytime at <a href="${process.env.NEXT_PUBLIC_SITE_URL || "https://getgradedge.com"}/mentor-apply">your application portal</a>.</p>`,
      reason: "You submitted a mentor application on GradEdge.",
    });

    const emailRes = await sendEmail({
      to: d.primary_email,
      subject: "GradEdge Mentor Application Received",
      html,
      text,
    });

    await supabase.from("email_log").insert({
      recipient: d.primary_email,
      template_key: "mentor_application_submitted",
      subject: "GradEdge Mentor Application Received",
      status: emailRes.mocked ? "mocked" : emailRes.success ? "sent" : "failed",
      related_entity: "mentor_application",
      related_id: draft.id,
    });

    return NextResponse.json({
      success: true,
      applicationId: draft.id,
      status: "submitted",
      captchaMocked: Boolean(captchaRes.mocked),
    });
  } catch (err: any) {
    console.error("[Mentor Apply Submit Error]", err);
    return NextResponse.json({ error: "Failed to submit application." }, { status: 500 });
  }
}

