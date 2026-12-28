import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { sendEmail } from "@/lib/email";
import { renderBrandedLayout } from "@/lib/email/layout";
import { isDisposableEmail } from "@/lib/mentor-apply/constants";

export async function POST(request: NextRequest) {
  try {
    const authClient = await createClient();
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const { academicEmail } = await request.json();
    const cleanEmail = String(academicEmail || "").trim().toLowerCase();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json({ error: "Please enter a valid academic email." }, { status: 400 });
    }

    if (isDisposableEmail(cleanEmail)) {
      return NextResponse.json(
        { error: "Disposable email addresses are not permitted." },
        { status: 400 }
      );
    }

    const token = crypto.randomBytes(24).toString("hex");
    const supabase = createServiceRoleClient();

    const { data: draft } = await supabase
      .from("mentor_applications")
      .select("id")
      .eq("user_id", user.id)
      .eq("status", "draft")
      .maybeSingle();

    if (!draft) {
      return NextResponse.json({ error: "Save Step 1 before verifying your academic email." }, { status: 400 });
    }

    await supabase
      .from("mentor_applications")
      .update({
        academic_email: cleanEmail,
        academic_verify_token: token,
        academic_email_verified: false,
      })
      .eq("id", draft.id)
      .eq("user_id", user.id);

    const origin = new URL(request.url).origin;
    const verifyUrl = `${origin}/api/mentor-apply/academic-verify?token=${encodeURIComponent(token)}`;
    const { html, text } = renderBrandedLayout({
      title: "Verify your academic email",
      bodyHtml: `<p>Click the button below to verify your institutional email address for your GradEdge mentor application.</p>
        <p style="margin:24px 0;"><a href="${verifyUrl}" style="background:#C8963E;color:#14263F;padding:12px 20px;text-decoration:none;font-weight:bold;border-radius:2px;">Verify academic email</a></p>`,
      reason: "You requested academic email verification for your GradEdge mentor application.",
    });

    const emailRes = await sendEmail({
      to: cleanEmail,
      subject: "Verify your academic email — GradEdge Mentor Application",
      html,
      text,
    });

    await supabase.from("email_log").insert({
      recipient: cleanEmail,
      template_key: "mentor_academic_verify",
      subject: "Verify your academic email — GradEdge Mentor Application",
      status: emailRes.mocked ? "mocked" : emailRes.success ? "sent" : "failed",
      related_entity: "mentor_application",
      related_id: draft.id,
    });

    return NextResponse.json({
      success: emailRes.success,
      mocked: Boolean(emailRes.mocked),
      message: emailRes.mocked
        ? "MOCK email logged (RESEND_API_KEY missing)."
        : `Verification link sent to ${cleanEmail}.`,
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to send verification link." }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  const origin = new URL(request.url).origin;
  if (!token) {
    return NextResponse.redirect(`${origin}/mentor-apply`);
  }

  const supabase = createServiceRoleClient();
  const { data: app } = await supabase
    .from("mentor_applications")
    .select("id")
    .eq("academic_verify_token", token)
    .maybeSingle();

  if (app) {
    await supabase
      .from("mentor_applications")
      .update({
        academic_email_verified: true,
        academic_verify_token: null,
      })
      .eq("id", app.id);
  }

  return NextResponse.redirect(`${origin}/mentor-apply?academic_verified=1`);
}

