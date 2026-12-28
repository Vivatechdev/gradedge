import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { requireAdminApi } from "@/lib/mentor-onboarding/admin-auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const body = await req.json();
  const action = String(body?.action || "");

  const adminSb = createServiceRoleClient();
  const updatePayload: Record<string, any> = {};

  if (typeof body?.probation_notes === "string") {
    updatePayload.probation_notes = body.probation_notes;
  }

  if (action === "confirm_active") {
    updatePayload.status = "active";
  } else if (action === "pause") {
    updatePayload.status = "paused";
    updatePayload.pause_reason = String(body?.reason || "Paused by admin");
  } else if (action === "offboard") {
    updatePayload.status = "offboarded";
    updatePayload.offboard_reason = String(body?.reason || "Offboarded by admin");
    updatePayload.offboard_checklist = body?.checklist || {};
  }

  const { data: updated, error } = await adminSb
    .from("mentors")
    .update(updatePayload)
    .eq("profile_id", id)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message || "Mentor not found" }, { status: 404 });
  }

  await adminSb.from("audit_logs").insert({
    actor_id: auth.user.id,
    action: `mentor.${action || "updated"}`,
    entity_type: "mentor",
    entity_id: id,
    metadata: { status: updated.status, reason: body?.reason || null },
  });

  return NextResponse.json({ ok: true, mentor: updated });
}

