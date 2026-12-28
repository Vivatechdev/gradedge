import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { transitionApplicationStatus } from "@/lib/mentor-onboarding/state-machine";

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();

  if (authErr || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const adminSb = createServiceRoleClient();
  const { data: app } = await adminSb
    .from("mentor_applications")
    .select("id, user_id, status")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!app) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }
  if (app.status !== "training") {
    return NextResponse.json(
      { error: "Training is only available during the training stage." },
      { status: 400 }
    );
  }

  if (body?.action === "complete_module") {
    const moduleId = String(body?.moduleId || "").trim();
    if (!moduleId) {
      return NextResponse.json({ error: "moduleId is required" }, { status: 400 });
    }
    await adminSb
      .from("mentor_training_progress")
      .upsert(
        { application_id: app.id, module_id: moduleId, completed_at: new Date().toISOString() },
        { onConflict: "application_id,module_id" }
      );
    return NextResponse.json({ ok: true });
  }

  if (body?.action === "submit_quiz") {
    const answers = (body?.answers || {}) as Record<string, number>;

    // Enforce 1-hour cooldown after a failed attempt
    const { data: lastAttempt } = await adminSb
      .from("mentor_quiz_attempts")
      .select("passed, attempted_at")
      .eq("application_id", app.id)
      .order("attempted_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (lastAttempt && !lastAttempt.passed) {
      const elapsedMs = Date.now() - new Date(lastAttempt.attempted_at).getTime();
      const oneHourMs = 60 * 60 * 1000;
      if (elapsedMs < oneHourMs) {
        const retryAfterSeconds = Math.ceil((oneHourMs - elapsedMs) / 1000);
        return NextResponse.json(
          {
            error: `Please wait before retaking the quiz. Cooldown remaining: ${Math.ceil(
              retryAfterSeconds / 60
            )} minute(s).`,
            retryAfterSeconds,
          },
          { status: 429 }
        );
      }
    }

    const [{ data: questions }, { data: passSetting }] = await Promise.all([
      adminSb
        .from("mentor_quiz_questions")
        .select("id, correct_index, explanation")
        .order("sort_order", { ascending: true }),
      adminSb
        .from("settings")
        .select("value")
        .eq("key", "quiz_pass_mark")
        .maybeSingle(),
    ]);

    const qList = questions || [];
    if (qList.length === 0) {
      return NextResponse.json({ error: "Quiz questions not configured." }, { status: 500 });
    }

    const passMark = Number(passSetting?.value ?? 80) || 80;
    let correctCount = 0;
    const feedback: Record<string, { correct: boolean; explanation: string }> = {};

    for (const q of qList) {
      const selected = Number(answers[q.id]);
      const isCorrect = selected === q.correct_index;
      if (isCorrect) correctCount++;
      feedback[q.id] = {
        correct: isCorrect,
        explanation: q.explanation,
      };
    }

    const scorePercent = Math.round((correctCount / qList.length) * 100);
    const passed = scorePercent >= passMark;
    const nowIso = new Date().toISOString();

    await adminSb.from("mentor_quiz_attempts").insert({
      application_id: app.id,
      score_percent: scorePercent,
      passed,
      answers,
      attempted_at: nowIso,
    });

    await adminSb
      .from("mentor_applications")
      .update({
        quiz_last_score: scorePercent,
        quiz_last_attempt_at: nowIso,
        ...(passed ? { training_completed_at: nowIso, quiz_passed_at: nowIso } : {}),
      })
      .eq("id", app.id);

    await adminSb.from("application_events").insert({
      application_id: app.id,
      actor_id: user.id,
      event_type: passed ? "quiz_passed" : "quiz_failed",
      details: { scorePercent, passMark },
    });

    if (passed) {
      await transitionApplicationStatus({
        applicationId: app.id,
        toStatus: "profile_setup",
        actorId: user.id,
      });
    }

    return NextResponse.json({
      ok: true,
      scorePercent,
      passMark,
      passed,
      feedback,
      cooldownRemainingSeconds: passed ? 0 : 3600,
    });
  }

  return NextResponse.json({ error: "Unsupported training action." }, { status: 400 });
}

