import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();

  if (authErr || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const adminSb = createServiceRoleClient();
  const { data: app } = await adminSb
    .from("mentor_applications")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!app) {
    return NextResponse.json({ application: null });
  }

  const [
    { data: events },
    { data: messages },
    { data: emails },
    { data: agreement },
    { data: modules },
    { data: questions },
    { data: progress },
    { data: attempts },
    { data: idVerification },
    { data: settingsRows },
  ] = await Promise.all([
    adminSb
      .from("application_events")
      .select("id, event_type, details, created_at")
      .eq("application_id", app.id)
      .order("created_at", { ascending: true }),
    adminSb
      .from("application_messages")
      .select("id, sender_role, message, attachment_paths, created_at")
      .eq("application_id", app.id)
      .order("created_at", { ascending: true }),
    adminSb
      .from("email_log")
      .select("id, template_key, subject, status, created_at")
      .eq("related_entity", "mentor_application")
      .eq("related_id", app.id)
      .order("created_at", { ascending: false }),
    adminSb
      .from("mentor_agreements")
      .select("id, version, title, body_markdown, is_draft")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    adminSb
      .from("mentor_training_modules")
      .select("id, slug, title, sort_order, body_markdown")
      .eq("is_published", true)
      .order("sort_order", { ascending: true }),
    adminSb
      .from("mentor_quiz_questions")
      .select("id, module_id, question, options, sort_order")
      .order("sort_order", { ascending: true }),
    adminSb
      .from("mentor_training_progress")
      .select("module_id, completed_at")
      .eq("application_id", app.id),
    adminSb
      .from("mentor_quiz_attempts")
      .select("id, score_percent, passed, attempted_at")
      .eq("application_id", app.id)
      .order("attempted_at", { ascending: false })
      .limit(5),
    adminSb
      .from("application_id_verifications")
      .select("id, provider, reference, status, decision_reason, decided_at, created_at")
      .eq("application_id", app.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    adminSb
      .from("settings")
      .select("key, value")
      .in("key", ["mentor_share_percent", "quiz_pass_mark", "payout_schedule_text"]),
  ]);

  const settingsMap: Record<string, any> = {};
  for (const row of settingsRows || []) {
    settingsMap[row.key] = row.value;
  }

  const sharePercent = Number(settingsMap.mentor_share_percent ?? 70) || 70;
  const quizPassMark = Number(settingsMap.quiz_pass_mark ?? 80) || 80;
  const todayFormatted = new Date().toLocaleDateString("en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const renderedAgreement = agreement
    ? {
        ...agreement,
        rendered_markdown: agreement.body_markdown
          .replace(/\{\{name\}\}/g, app.full_name || app.display_first_name || "Mentor")
          .replace(/\{\{date\}\}/g, todayFormatted)
          .replace(/\{\{mentor_share_percent\}\}/g, String(sharePercent)),
      }
    : null;

  // Calculate 1-hour quiz cooldown if latest attempt failed
  let cooldownRemainingSeconds = 0;
  const latestAttempt = (attempts || [])[0];
  if (latestAttempt && !latestAttempt.passed) {
    const elapsedMs = Date.now() - new Date(latestAttempt.attempted_at).getTime();
    const oneHourMs = 60 * 60 * 1000;
    if (elapsedMs < oneHourMs) {
      cooldownRemainingSeconds = Math.ceil((oneHourMs - elapsedMs) / 1000);
    }
  }

  return NextResponse.json({
    application: app,
    events: events || [],
    messages: messages || [],
    emails: emails || [],
    agreement: renderedAgreement,
    training: {
      modules: modules || [],
      questions: questions || [],
      completedModuleIds: (progress || []).map((p: any) => p.module_id),
      attempts: attempts || [],
      passMark: quizPassMark,
      cooldownRemainingSeconds,
    },
    idVerification: idVerification || null,
    settings: {
      mentorSharePercent: sharePercent,
      quizPassMark,
      payoutScheduleText: String(
        settingsMap.payout_schedule_text || "Bi-weekly on the 1st and 15th of each month"
      ).replace(/^"|"$/g, ""),
    },
  });
}

