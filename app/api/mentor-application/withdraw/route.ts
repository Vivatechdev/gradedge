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
  const action = String(body?.action || "withdraw");
  const reason = String(body?.reason || "").trim();

  const adminSb = createServiceRoleClient();
  const { data: app } = await adminSb
    .from("mentor_applications")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!app) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  if (action === "delete_request") {
    const nowIso = new Date().toISOString();
    await adminSb
      .from("mentor_applications")
      .update({ deletion_requested_at: nowIso })
      .eq("id", app.id);

    await adminSb.from("application_events").insert({
      application_id: app.id,
      actor_id: user.id,
      event_type: "deletion_requested",
      details: { reason: reason || "Applicant requested data deletion." },
    });

    await adminSb.from("audit_logs").insert({
      actor_id: user.id,
      action: "mentor_application.deletion_requested",
      entity_type: "mentor_application",
      entity_id: app.id,
    });

    return NextResponse.json({
      ok: true,
      message: "Data deletion request recorded. Our privacy team will process it promptly.",
    });
  }

  if (["withdrawn", "declined"].includes(app.status)) {
    return NextResponse.json({ error: "Application is already closed." }, { status: 400 });
  }

  const res = await transitionApplicationStatus({
    applicationId: app.id,
    toStatus: "withdrawn",
    actorId: user.id,
    reason: reason || "Withdrawn by applicant",
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json({ ok: true, application: res.application });
}

