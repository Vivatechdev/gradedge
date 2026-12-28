import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { transitionApplicationStatus } from "@/lib/mentor-onboarding/state-machine";
import { generateAgreementPdfBuffer } from "@/lib/mentor-onboarding/agreement-pdf";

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
  const signatureName = String(body?.signature_name || "").trim();
  const accepted = body?.accepted === true;

  if (!accepted) {
    return NextResponse.json({ error: "You must check the agreement box to sign." }, { status: 400 });
  }
  if (signatureName.length < 2) {
    return NextResponse.json({ error: "Please type your full name to sign." }, { status: 400 });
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
  if (!["id_verified", "agreement_sent"].includes(app.status)) {
    return NextResponse.json(
      { error: "Agreement signing is not available at your current stage." },
      { status: 400 }
    );
  }

  // If still at id_verified, move through agreement_sent first
  if (app.status === "id_verified") {
    await transitionApplicationStatus({
      applicationId: app.id,
      toStatus: "agreement_sent",
      actorId: user.id,
    });
  }

  const [{ data: agreement }, { data: shareSetting }] = await Promise.all([
    adminSb
      .from("mentor_agreements")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    adminSb
      .from("settings")
      .select("value")
      .eq("key", "mentor_share_percent")
      .maybeSingle(),
  ]);

  const version = agreement?.version || "1.0";
  const title = agreement?.title || "GradEdge Mentor Services Agreement";
  const sharePercent = Number(shareSetting?.value ?? 70) || 70;
  const signedAt = new Date().toISOString();
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const ua = req.headers.get("user-agent") || "unknown";
  const uaHash = crypto.createHash("sha256").update(ua).digest("hex");

  const renderedText = (agreement?.body_markdown || "GradEdge Mentor Services Agreement")
    .replace(/\{\{name\}\}/g, app.full_name || signatureName)
    .replace(
      /\{\{date\}\}/g,
      new Date(signedAt).toLocaleDateString("en-GB", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    )
    .replace(/\{\{mentor_share_percent\}\}/g, String(sharePercent));

  const pdfBuffer = generateAgreementPdfBuffer({
    version,
    title,
    renderedText,
    signerName: signatureName,
    signedAt,
    ipAddress: ip,
    userAgentHash: uaHash,
  });

  const pdfPath = `${user.id}/${app.id}/mentor-agreement-v${version}-${Date.now()}.pdf`;
  await adminSb.storage
    .from("application-docs")
    .upload(pdfPath, pdfBuffer, { contentType: "application/pdf", upsert: false });

  const signedRes = await transitionApplicationStatus({
    applicationId: app.id,
    toStatus: "agreement_signed",
    actorId: user.id,
    extraUpdate: {
      agreement_version: version,
      agreement_signed_at: signedAt,
      agreement_signature_name: signatureName,
      agreement_ip: ip,
      agreement_ua_hash: uaHash,
      agreement_pdf_path: pdfPath,
    },
    extraEmailVars: { version },
    attachments: [
      {
        filename: `GradEdge-Mentor-Agreement-v${version}.pdf`,
        content: pdfBuffer.toString("base64"),
        isBase64: true,
      },
    ],
  });

  if (!signedRes.ok) {
    return NextResponse.json({ error: signedRes.error }, { status: signedRes.status });
  }

  // Advance automatically from agreement_signed -> training
  const trainingRes = await transitionApplicationStatus({
    applicationId: app.id,
    toStatus: "training",
    actorId: user.id,
  });

  return NextResponse.json({
    ok: true,
    application: trainingRes.ok ? trainingRes.application : signedRes.application,
  });
}

