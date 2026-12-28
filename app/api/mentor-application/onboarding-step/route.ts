import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import {
  transitionApplicationStatus,
  sendOnboardingTemplateEmail,
} from "@/lib/mentor-onboarding/state-machine";
import { encryptField, maskAccountNumber } from "@/lib/security/encryption";
import { paystack } from "@/lib/payments/paystack";
import { countWords } from "@/lib/mentor-apply/constants";
import { scanUploadedFile } from "@/lib/adapters/virus-scan";

const TAX_ID_COUNTRIES = new Set(["US", "UNITED STATES", "GB", "UK", "UNITED KINGDOM", "CA", "CANADA", "DE", "GERMANY", "NG", "NIGERIA"]);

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

  const contentType = req.headers.get("content-type") || "";
  let body: any = {};
  let photoFile: File | null = null;

  if (contentType.includes("multipart/form-data")) {
    const fd = await req.formData();
    body = JSON.parse(String(fd.get("payload") || "{}"));
    const pf = fd.get("photo");
    if (pf instanceof File && pf.size > 0) photoFile = pf;
  } else {
    body = await req.json();
  }

  if (body?.step === "profile_setup") {
    if (app.status !== "profile_setup") {
      return NextResponse.json({ error: "Not in profile_setup stage." }, { status: 400 });
    }

    const displayFirstName = String(body?.display_first_name || app.display_first_name || "").trim();
    const headline = String(body?.headline || "").trim();
    const bio = String(body?.bio || "").trim();
    const bioWords = countWords(bio);

    if (displayFirstName.length < 2) {
      return NextResponse.json({ error: "Please enter the first name students will see." }, { status: 400 });
    }
    if (bioWords < 10 || bioWords > 150) {
      return NextResponse.json(
        { error: `Short bio must be between 10 and 150 words (currently ${bioWords}).` },
        { status: 400 }
      );
    }

    let photoPath = app.profile_photo_path || null;
    if (photoFile) {
      if (photoFile.size > 5 * 1024 * 1024) {
        return NextResponse.json({ error: "Profile photo must be 5 MB or smaller." }, { status: 400 });
      }
      const scan = await scanUploadedFile({
        fileName: photoFile.name,
        mimeType: photoFile.type,
        sizeBytes: photoFile.size,
      });
      if (!scan.clean) {
        return NextResponse.json({ error: "Photo failed security scan." }, { status: 400 });
      }
      const buf = Buffer.from(await photoFile.arrayBuffer());
      photoPath = `${user.id}/${app.id}/profile-photo-${Date.now()}.png`;
      const { error: upErr } = await adminSb.storage
        .from("application-docs")
        .upload(photoPath, buf, { contentType: photoFile.type || "image/png", upsert: false });
      if (upErr) {
        return NextResponse.json({ error: upErr.message }, { status: 500 });
      }
    }

    // Save availability_rules & availability_exceptions
    if (Array.isArray(body?.availability_rules)) {
      await adminSb.from("availability_rules").delete().eq("mentor_id", user.id);
      const validRules = body.availability_rules
        .filter((r: any) => r.weekday >= 0 && r.weekday <= 6 && r.start_time && r.end_time && r.end_time > r.start_time)
        .map((r: any) => ({
          mentor_id: user.id,
          weekday: Number(r.weekday),
          start_time: r.start_time,
          end_time: r.end_time,
          timezone: app.timezone || "UTC",
        }));
      if (validRules.length > 0) {
        await adminSb.from("availability_rules").insert(validRules);
      }
    }

    if (Array.isArray(body?.availability_exceptions)) {
      await adminSb.from("availability_exceptions").delete().eq("mentor_id", user.id);
      const validEx = body.availability_exceptions
        .filter((ex: any) => ex.date)
        .map((ex: any) => ({
          mentor_id: user.id,
          date: ex.date,
          is_unavailable: ex.is_unavailable !== false,
          start_time: ex.start_time || null,
          end_time: ex.end_time || null,
        }));
      if (validEx.length > 0) {
        await adminSb.from("availability_exceptions").insert(validEx);
      }
    }

    const res = await transitionApplicationStatus({
      applicationId: app.id,
      toStatus: "payout_setup",
      actorId: user.id,
      extraUpdate: {
        display_first_name: displayFirstName,
        profile_headline: headline,
        profile_bio: bio,
        profile_photo_path: photoPath,
        profile_approval_status: "pending",
        disciplines: Array.isArray(body?.disciplines) ? body.disciplines : app.disciplines,
        software: Array.isArray(body?.software) ? body.software : app.software,
        study_levels: Array.isArray(body?.study_levels) ? body.study_levels : app.study_levels,
        languages: Array.isArray(body?.languages) ? body.languages : app.languages,
        services_offered: Array.isArray(body?.services_offered)
          ? body.services_offered
          : app.services_offered,
        max_students: body?.max_students ? Number(body.max_students) : app.max_students,
        weekly_hours: body?.weekly_hours ? Number(body.weekly_hours) : app.weekly_hours,
      },
    });

    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json({ ok: true, application: res.application });
  }

  if (body?.step === "payout_setup") {
    if (app.status !== "payout_setup") {
      return NextResponse.json({ error: "Not in payout_setup stage." }, { status: 400 });
    }

    const country = String(body?.country || app.country || "").trim();
    const bankName = String(body?.bank_name || "").trim();
    const bankCode = String(body?.bank_code || "").trim();
    const accountName = String(body?.account_name || "").trim();
    const accountNumber = String(body?.account_number || "").replace(/\s+/g, "");
    const taxId = String(body?.tax_id || "").trim();

    if (country.length < 2 || bankName.length < 2 || accountName.length < 2 || accountNumber.length < 6) {
      return NextResponse.json(
        { error: "Please enter valid country, bank, account name, and account number." },
        { status: 400 }
      );
    }

    if (TAX_ID_COUNTRIES.has(country.toUpperCase()) && taxId.length < 4) {
      return NextResponse.json(
        { error: `A Tax ID is required for payouts in ${country}.` },
        { status: 400 }
      );
    }

    const resolved = await paystack.resolveAccountName(accountNumber, bankCode);
    const finalAccountName = resolved.accountName || accountName;
    const currency = country.toUpperCase() === "NIGERIA" || country.toUpperCase() === "NG" ? "NGN" : "USD";

    const recipient = await paystack.createTransferRecipient({
      name: finalAccountName,
      accountNumber,
      bankCode,
      currency,
    });

    const last4 = accountNumber.slice(-4);
    const encryptedAcc = encryptField(accountNumber);
    const encryptedTax = taxId ? encryptField(taxId) : null;

    await adminSb.from("mentor_payout_accounts").upsert(
      {
        mentor_id: user.id,
        application_id: app.id,
        country,
        bank_name: bankName,
        bank_code: bankCode || null,
        account_name: finalAccountName,
        account_number_encrypted: encryptedAcc,
        account_number_last4: last4,
        tax_id_encrypted: encryptedTax,
        paystack_recipient_code: recipient.recipientCode || null,
        provider_mode: recipient.mocked ? "stub" : "paystack",
      },
      { onConflict: "mentor_id" }
    );

    const res = await transitionApplicationStatus({
      applicationId: app.id,
      toStatus: "pending_activation",
      actorId: user.id,
    });
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });

    await sendOnboardingTemplateEmail({
      application: res.application,
      templateKey: "payout_received",
      vars: { last4 },
    });

    return NextResponse.json({
      ok: true,
      application: res.application,
      maskedAccount: maskAccountNumber(last4),
      stubNotice: recipient.mocked
        ? "Your payout details have been saved securely for manual verification."
        : null,
    });
  }

  return NextResponse.json({ error: "Invalid onboarding step." }, { status: 400 });
}
