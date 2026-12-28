import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { maskAccountNumber } from "@/lib/security/encryption";

export async function GET() {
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
    return NextResponse.json({ error: "No application data found" }, { status: 404 });
  }

  const [
    { data: qualifications },
    { data: answers },
    { data: referees },
    { data: events },
    { data: messages },
    { data: emails },
    { data: payout },
    { data: idVerifications },
  ] = await Promise.all([
    adminSb.from("application_qualifications").select("*").eq("application_id", app.id),
    adminSb
      .from("application_answers")
      .select("question_key, answer_text, created_at")
      .eq("application_id", app.id),
    adminSb.from("application_referees").select("*").eq("application_id", app.id),
    adminSb.from("application_events").select("event_type, details, created_at").eq("application_id", app.id),
    adminSb.from("application_messages").select("sender_role, message, created_at").eq("application_id", app.id),
    adminSb.from("email_log").select("template_key, subject, status, created_at").eq("related_id", app.id),
    adminSb
      .from("mentor_payout_accounts")
      .select("country, bank_name, account_name, account_number_last4, provider_mode, created_at")
      .eq("mentor_id", user.id)
      .maybeSingle(),
    adminSb
      .from("application_id_verifications")
      .select("provider, status, consent_captured_at, decided_at, images_deleted_at")
      .eq("application_id", app.id),
  ]);

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    application: app,
    qualifications: qualifications || [],
    answers: answers || [],
    referees: referees || [],
    events: events || [],
    messages: messages || [],
    emails: emails || [],
    idVerifications: idVerifications || [],
    payoutAccount: payout
      ? {
          ...payout,
          account_number_masked: maskAccountNumber(payout.account_number_last4),
        }
      : null,
  });
}

