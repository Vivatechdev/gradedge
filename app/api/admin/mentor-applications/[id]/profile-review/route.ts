import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { requireAdminApi } from "@/lib/mentor-onboarding/admin-auth";
import { sendOnboardingTemplateEmail } from "@/lib/mentor-onboarding/state-machine";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const body = await req.json();
  const decision = body?.decision === "approved" ? "approved" : "changes_requested";
  const notes = String(body?.notes || "").trim();
  const editedBio = typeof body?.profile_bio === "string" ? body.profile_bio.trim() : undefined;
  const editedFirstName =
    typeof body?.display_first_name === "string" ? body.display_first_name.trim() : undefined;

  const adminSb = createServiceRoleClient();
  const updatePayload: Record<string, any> = {
    profile_approval_status: decision,
    profile_review_notes: notes || null,
  };
  if (editedBio !== undefined) updatePayload.profile_bio = editedBio;
  if (editedFirstName !== undefined) updatePayload.display_first_name = editedFirstName;
  if (decision === "changes_requested") {
    updatePayload.status = "profile_setup";
  }

  const { data: updated, error } = await adminSb
    .from("mentor_applications")
    .update(updatePayload)
    .eq("id", id)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message || "Application not found" }, { status: 404 });
  }

  await adminSb.from("application_events").insert({
    application_id: id,
    actor_id: auth.user.id,
    event_type: `profile_${decision}`,
    details: { notes: notes || null },
  });

  await sendOnboardingTemplateEmail({
    application: updated,
    templateKey: decision === "approved" ? "profile_approved" : "profile_changes_requested",
    vars: { message: notes },
  });

  return NextResponse.json({ ok: true, application: updated });
}

