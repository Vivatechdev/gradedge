import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/mentor-onboarding/admin-auth";
import {
  transitionApplicationStatus,
  MentorApplicationStatus,
  ALL_MENTOR_STATUSES,
} from "@/lib/mentor-onboarding/state-machine";

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const ids = Array.isArray(body?.ids) ? body.ids.map(String) : [];
  const toStatus = String(body?.toStatus || "") as MentorApplicationStatus;
  const reason = typeof body?.reason === "string" ? body.reason.trim() : undefined;

  if (ids.length === 0 || ids.length > 100) {
    return NextResponse.json({ error: "Select between 1 and 100 applications." }, { status: 400 });
  }
  if (!ALL_MENTOR_STATUSES.includes(toStatus)) {
    return NextResponse.json({ error: "Invalid target status." }, { status: 400 });
  }

  const results: Array<{ id: string; ok: boolean; error?: string }> = [];
  for (const id of ids) {
    const res = await transitionApplicationStatus({
      applicationId: id,
      toStatus,
      actorId: auth.user.id,
      reason,
    });
    results.push({ id, ok: res.ok, error: res.ok ? undefined : res.error });
  }

  return NextResponse.json({
    ok: true,
    succeeded: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok),
  });
}

