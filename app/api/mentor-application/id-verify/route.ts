import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getIdVerificationAdapter } from "@/lib/adapters/id-verification";
import { scanUploadedFile } from "@/lib/adapters/virus-scan";
import { transitionApplicationStatus } from "@/lib/mentor-onboarding/state-machine";

const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png"];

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
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!app) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  // Strictly block declined or non-shortlisted applicants from ID verification
  if (!["shortlisted", "id_pending", "id_failed"].includes(app.status)) {
    return NextResponse.json(
      { error: "ID verification is only available for shortlisted applicants." },
      { status: 403 }
    );
  }

  if (app.status === "id_failed" && (app.id_retry_count || 0) >= 1) {
    return NextResponse.json(
      { error: "Maximum ID verification retry limit reached. Please contact support." },
      { status: 400 }
    );
  }

  const formData = await req.formData();
  const consent = formData.get("consent") === "true";
  if (!consent) {
    return NextResponse.json(
      { error: "Explicit consent is required before uploading identity documents." },
      { status: 400 }
    );
  }

  const idDoc = formData.get("id_document");
  const selfie = formData.get("selfie");
  if (!(idDoc instanceof File) || !(selfie instanceof File)) {
    return NextResponse.json(
      { error: "Both a government-issued ID and a selfie image are required." },
      { status: 400 }
    );
  }

  for (const f of [idDoc, selfie]) {
    if (!ALLOWED_TYPES.includes(f.type)) {
      return NextResponse.json(
        { error: "Files must be PDF, JPG, or PNG." },
        { status: 400 }
      );
    }
    if (f.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Each file must be 10 MB or smaller." },
        { status: 400 }
      );
    }
  }

  const idBuf = Buffer.from(await idDoc.arrayBuffer());
  const selfieBuf = Buffer.from(await selfie.arrayBuffer());

  for (const [f, buf] of [
    [idDoc, idBuf],
    [selfie, selfieBuf],
  ] as const) {
    const scan = await scanUploadedFile({
      fileName: f.name,
      mimeType: f.type,
      sizeBytes: f.size,
    });
    if (!scan.clean) {
      return NextResponse.json({ error: "File failed security scan." }, { status: 400 });
    }
  }

  const ts = Date.now();
  const idPath = `${user.id}/${app.id}/gov-id-${ts}-${idDoc.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const selfiePath = `${user.id}/${app.id}/selfie-${ts}-${selfie.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

  const [up1, up2] = await Promise.all([
    adminSb.storage
      .from("id-verification")
      .upload(idPath, idBuf, { contentType: idDoc.type, upsert: false }),
    adminSb.storage
      .from("id-verification")
      .upload(selfiePath, selfieBuf, { contentType: selfie.type, upsert: false }),
  ]);

  if (up1.error || up2.error) {
    return NextResponse.json(
      { error: up1.error?.message || up2.error?.message || "Upload failed" },
      { status: 500 }
    );
  }

  const adapter = getIdVerificationAdapter();
  const session = await adapter.createSession({
    applicationId: app.id,
    userId: user.id,
    fullName: app.full_name || "Applicant",
    email: app.primary_email,
    country: app.country || "NG",
  });

  // Never store ID numbers: only provider, reference, status, consent timestamp, and private paths
  await adminSb.from("application_id_verifications").insert({
    application_id: app.id,
    provider: session.provider,
    reference: session.sessionId,
    status: "pending",
    consent_captured_at: new Date().toISOString(),
    id_document_path: idPath,
    selfie_path: selfiePath,
  });

  const retryCount = app.status === "id_failed" ? (app.id_retry_count || 0) + 1 : app.id_retry_count || 0;

  if (app.status !== "id_pending") {
    await transitionApplicationStatus({
      applicationId: app.id,
      toStatus: "id_pending",
      actorId: user.id,
      extraUpdate: {
        id_provider: session.provider,
        id_reference: session.sessionId,
        id_retry_count: retryCount,
      },
    });
  } else {
    await adminSb
      .from("mentor_applications")
      .update({
        id_provider: session.provider,
        id_reference: session.sessionId,
      })
      .eq("id", app.id);
  }

  return NextResponse.json({
    ok: true,
    session,
  });
}

