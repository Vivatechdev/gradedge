import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { transitionApplicationStatus } from "@/lib/mentor-onboarding/state-machine";
import { scanUploadedFile } from "@/lib/adapters/virus-scan";

export async function POST(req: NextRequest) {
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
    .select("id, user_id, status")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!app) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  let messageText = "";
  const attachmentPaths: string[] = [];

  const contentType = req.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    messageText = String(formData.get("message") || "").trim();
    const file = formData.get("file");
    if (file instanceof File && file.size > 0) {
      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json({ error: "Attachment must be 10 MB or smaller." }, { status: 400 });
      }
      const buf = Buffer.from(await file.arrayBuffer());
      const scan = await scanUploadedFile({
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
      });
      if (!scan.clean) {
        return NextResponse.json({ error: "File failed security scan." }, { status: 400 });
      }
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `${user.id}/messages/${Date.now()}-${safeName}`;
      const { error: uploadErr } = await adminSb.storage
        .from("application-docs")
        .upload(storagePath, buf, { contentType: file.type || "application/pdf", upsert: false });
      if (uploadErr) {
        return NextResponse.json({ error: uploadErr.message }, { status: 500 });
      }
      attachmentPaths.push(storagePath);
    }
  } else {
    const body = await req.json();
    messageText = String(body?.message || "").trim();
  }

  if (messageText.length < 2) {
    return NextResponse.json({ error: "Please enter a reply message." }, { status: 400 });
  }

  await adminSb.from("application_messages").insert({
    application_id: app.id,
    sender_id: user.id,
    sender_role: "applicant",
    message: messageText,
    attachment_paths: attachmentPaths,
  });

  await adminSb.from("application_events").insert({
    application_id: app.id,
    actor_id: user.id,
    event_type: "applicant_replied",
    details: { hasAttachment: attachmentPaths.length > 0 },
  });

  if (app.status === "info_needed") {
    await transitionApplicationStatus({
      applicationId: app.id,
      toStatus: "under_review",
      actorId: user.id,
      message: "Applicant replied to information request.",
    });
  }

  return NextResponse.json({ ok: true });
}

