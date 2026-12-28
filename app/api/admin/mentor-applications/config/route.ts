import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { requireAdminApi } from "@/lib/mentor-onboarding/admin-auth";

const SETTING_KEYS = [
  "mentor_share_percent",
  "reapply_after_months",
  "quiz_pass_mark",
  "probation_days",
  "id_retention_days",
  "application_expiry_days",
  "payout_schedule_text",
];

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const adminSb = createServiceRoleClient();
  const [
    { data: settingsRows },
    { data: emailTemplates },
    { data: agreements },
    { data: modules },
    { data: questions },
  ] = await Promise.all([
    adminSb.from("settings").select("key, value").in("key", SETTING_KEYS),
    adminSb.from("mentor_email_templates").select("*").order("template_key"),
    adminSb.from("mentor_agreements").select("*").order("created_at", { ascending: false }),
    adminSb.from("mentor_training_modules").select("*").order("sort_order", { ascending: true }),
    adminSb.from("mentor_quiz_questions").select("*").order("sort_order", { ascending: true }),
  ]);

  const settings: Record<string, any> = {};
  for (const row of settingsRows || []) {
    settings[row.key] = row.value;
  }

  return NextResponse.json({
    settings,
    emailTemplates: emailTemplates || [],
    agreements: agreements || [],
    modules: modules || [],
    questions: questions || [],
  });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const adminSb = createServiceRoleClient();
  const nowIso = new Date().toISOString();

  if (body?.type === "settings" && body?.settings) {
    for (const key of SETTING_KEYS) {
      if (body.settings[key] !== undefined) {
        await adminSb
          .from("settings")
          .upsert({ key, value: body.settings[key], updated_at: nowIso }, { onConflict: "key" });
      }
    }
    return NextResponse.json({ ok: true });
  }

  if (body?.type === "email_template" && body?.template_key) {
    await adminSb
      .from("mentor_email_templates")
      .update({
        subject: String(body.subject || ""),
        body_html: String(body.body_html || ""),
        updated_at: nowIso,
      })
      .eq("template_key", String(body.template_key));
    return NextResponse.json({ ok: true });
  }

  if (body?.type === "agreement" && body?.version) {
    await adminSb.from("mentor_agreements").update({ is_active: false }).neq("version", String(body.version));
    await adminSb.from("mentor_agreements").upsert(
      {
        version: String(body.version),
        title: String(body.title || "GradEdge Mentor Services Agreement"),
        body_markdown: String(body.body_markdown || ""),
        is_draft: Boolean(body.is_draft),
        is_active: true,
        created_by: auth.user.id,
        updated_at: nowIso,
      },
      { onConflict: "version" }
    );
    return NextResponse.json({ ok: true });
  }

  if (body?.type === "training_module" && body?.id) {
    await adminSb
      .from("mentor_training_modules")
      .update({
        title: String(body.title || ""),
        body_markdown: String(body.body_markdown || ""),
        updated_at: nowIso,
      })
      .eq("id", String(body.id));
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown config update type." }, { status: 400 });
}

