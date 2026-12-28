import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { requireAdminApi } from "@/lib/mentor-onboarding/admin-auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const adminSb = createServiceRoleClient();

  const { data: app, error } = await adminSb
    .from("mentor_applications")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !app) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  const [
    { data: qualifications },
    { data: documents },
    { data: answers },
    { data: referees },
    { data: events },
    { data: flags },
    { data: messages },
    { data: idVerifications },
    { data: quizAttempts },
  ] = await Promise.all([
    adminSb.from("application_qualifications").select("*").eq("application_id", id),
    adminSb.from("application_documents").select("*").eq("application_id", id),
    adminSb.from("application_answers").select("*").eq("application_id", id),
    adminSb.from("application_referees").select("*").eq("application_id", id),
    adminSb
      .from("application_events")
      .select("*")
      .eq("application_id", id)
      .order("created_at", { ascending: false }),
    adminSb.from("application_flags").select("*").eq("application_id", id),
    adminSb
      .from("application_messages")
      .select("*")
      .eq("application_id", id)
      .order("created_at", { ascending: true }),
    adminSb
      .from("application_id_verifications")
      .select("*")
      .eq("application_id", id)
      .order("created_at", { ascending: false }),
    adminSb
      .from("mentor_quiz_attempts")
      .select("*")
      .eq("application_id", id)
      .order("attempted_at", { ascending: false }),
  ]);

  // Generate 1-hour signed URLs for private documents
  const docsWithUrls = await Promise.all(
    (documents || []).map(async (d: any) => {
      const { data: signed } = await adminSb.storage
        .from("application-docs")
        .createSignedUrl(d.file_path, 3600);
      return { ...d, signed_url: signed?.signedUrl || null };
    })
  );

  let agreementPdfSignedUrl: string | null = null;
  if (app.agreement_pdf_path) {
    const { data: signed } = await adminSb.storage
      .from("application-docs")
      .createSignedUrl(app.agreement_pdf_path, 3600);
    agreementPdfSignedUrl = signed?.signedUrl || null;
  }

  const idvWithUrls = await Promise.all(
    (idVerifications || []).map(async (v: any) => {
      let idSignedUrl: string | null = null;
      let selfieSignedUrl: string | null = null;
      if (!v.images_deleted_at) {
        if (v.id_document_path) {
          const { data } = await adminSb.storage
            .from("id-verification")
            .createSignedUrl(v.id_document_path, 900);
          idSignedUrl = data?.signedUrl || null;
        }
        if (v.selfie_path) {
          const { data } = await adminSb.storage
            .from("id-verification")
            .createSignedUrl(v.selfie_path, 900);
          selfieSignedUrl = data?.signedUrl || null;
        }
      }
      return { ...v, id_signed_url: idSignedUrl, selfie_signed_url: selfieSignedUrl };
    })
  );

  return NextResponse.json({
    application: app,
    qualifications: qualifications || [],
    documents: docsWithUrls,
    agreementPdfSignedUrl,
    answers: answers || [],
    referees: referees || [],
    events: events || [],
    flags: flags || [],
    messages: messages || [],
    idVerifications: idvWithUrls,
    quizAttempts: quizAttempts || [],
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const body = await req.json();
  const internalNotes = typeof body?.internal_notes === "string" ? body.internal_notes : undefined;

  const adminSb = createServiceRoleClient();
  if (internalNotes !== undefined) {
    const { error } = await adminSb
      .from("mentor_applications")
      .update({ internal_notes: internalNotes })
      .eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await adminSb.from("application_events").insert({
      application_id: id,
      actor_id: auth.user.id,
      event_type: "internal_notes_updated",
      details: {},
    });
  }

  return NextResponse.json({ ok: true });
}

