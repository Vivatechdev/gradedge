import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { requireAdminApi } from "@/lib/mentor-onboarding/admin-auth";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const body = await req.json();
  const scores = Array.isArray(body?.scores) ? body.scores : [];

  if (scores.length === 0) {
    return NextResponse.json({ error: "No rubric scores provided." }, { status: 400 });
  }

  const adminSb = createServiceRoleClient();
  let total = 0;
  let count = 0;

  for (const s of scores) {
    const j = Math.min(5, Math.max(1, Number(s.score_judgment || 3)));
    const c = Math.min(5, Math.max(1, Number(s.score_clarity || 3)));
    const b = Math.min(5, Math.max(1, Number(s.score_boundaries || 3)));
    total += (j + c + b) / 3;
    count++;

    await adminSb
      .from("application_answers")
      .update({
        score_judgment: j,
        score_clarity: c,
        score_boundaries: b,
        reviewer_notes: String(s.reviewer_notes || ""),
      })
      .eq("application_id", id)
      .eq("question_key", String(s.question_key));
  }

  const avg = count > 0 ? Number((total / count).toFixed(2)) : null;
  await adminSb
    .from("mentor_applications")
    .update({ scenario_score_avg: avg })
    .eq("id", id);

  await adminSb.from("application_events").insert({
    application_id: id,
    actor_id: auth.user.id,
    event_type: "scenarios_scored",
    details: { scenario_score_avg: avg },
  });

  return NextResponse.json({ ok: true, scenario_score_avg: avg });
}

