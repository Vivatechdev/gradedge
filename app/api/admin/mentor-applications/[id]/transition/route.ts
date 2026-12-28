import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/mentor-onboarding/admin-auth";
import {
  transitionApplicationStatus,
  MentorApplicationStatus,
  ALL_MENTOR_STATUSES,
} from "@/lib/mentor-onboarding/state-machine";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const body = await req.json();
  const toStatus = String(body?.toStatus || "") as MentorApplicationStatus;

  if (!ALL_MENTOR_STATUSES.includes(toStatus)) {
    return NextResponse.json({ error: "Invalid target status." }, { status: 400 });
  }

  const message = typeof body?.message === "string" ? body.message.trim() : "";
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  const reapplyAfter = typeof body?.reapplyAfter === "string" ? body.reapplyAfter : null;

  if (toStatus === "info_needed" && message.length < 3) {
    return NextResponse.json(
      { error: "Please include a message explaining what information is needed." },
      { status: 400 }
    );
  }

  if (toStatus === "info_needed" && message) {
    const adminSb = createServiceRoleClient();
    await adminSb.from("application_messages").insert({
      application_id: id,
      sender_id: auth.user.id,
      sender_role: "admin",
      message,
      attachment_paths: [],
    });
  }

  const res = await transitionApplicationStatus({
    applicationId: id,
    toStatus,
    actorId: auth.user.id,
    reason: reason || undefined,
    message: message || undefined,
    reapplyAfter,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json({ ok: true, application: res.application });
}

