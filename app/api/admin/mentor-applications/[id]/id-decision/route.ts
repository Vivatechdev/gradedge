import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { requireAdminApi } from "@/lib/mentor-onboarding/admin-auth";
import { transitionApplicationStatus } from "@/lib/mentor-onboarding/state-machine";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const body = await req.json();
  const decision = body?.decision === "verified" ? "verified" : "failed";
  const reason = String(body?.reason || "").trim();

  if (decision === "failed" && reason.length < 3) {
    return NextResponse.json(
      { error: "Please provide a clear reason when failing ID verification." },
      { status: 400 }
    );
  }

  const adminSb = createServiceRoleClient();
  const nowIso = new Date().toISOString();

  // Update latest verification record (never storing any ID number)
  const { data: latestIdv } = await adminSb
    .from("application_id_verifications")
    .select("id")
    .eq("application_id", id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (latestIdv) {
    await adminSb
      .from("application_id_verifications")
      .update({
        status: decision,
        reviewer_id: auth.user.id,
        decision_reason: reason || null,
        decided_at: nowIso,
      })
      .eq("id", latestIdv.id);
  }

  const targetStatus = decision === "verified" ? "id_verified" : "id_failed";
  const res = await transitionApplicationStatus({
    applicationId: id,
    toStatus: targetStatus,
    actorId: auth.user.id,
    reason: reason || undefined,
    extraUpdate: {
      id_verified: decision === "verified",
      id_verified_at: decision === "verified" ? nowIso : null,
      id_reviewer_id: auth.user.id,
      id_decision_reason: reason || null,
    },
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  // If verified, automatically move to agreement_sent so the agreement is ready immediately
  if (decision === "verified") {
    const agRes = await transitionApplicationStatus({
      applicationId: id,
      toStatus: "agreement_sent",
      actorId: auth.user.id,
    });
    return NextResponse.json({
      ok: true,
      application: agRes.ok ? agRes.application : res.application,
    });
  }

  return NextResponse.json({ ok: true, application: res.application });
}

