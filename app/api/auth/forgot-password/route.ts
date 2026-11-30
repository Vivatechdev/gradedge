import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { ForgotPasswordSchema } from "@/lib/validators";
import { checkRateLimit, recordFailedAttempt } from "@/lib/auth/server";
import { sendPasswordResetEmail } from "@/lib/email";

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const result = ForgotPasswordSchema.safeParse(json);

    if (!result.success) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const { email } = result.data;

    // Rate limit forgot-password attempts
    const rateLimit = await checkRateLimit("forgot-password", email);
    if (!rateLimit.allowed) {
      const minutes = Math.ceil((rateLimit.retryAfterSeconds || 900) / 60);
      return NextResponse.json(
        {
          error: `Too many password reset requests. Please wait ${minutes} minute${
            minutes === 1 ? "" : "s"
          } before trying again.`,
        },
        { status: 429 }
      );
    }

    await recordFailedAttempt("forgot-password", email);

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://getgradedge.com";
    const adminSupabase = createServiceRoleClient();

    // Generate recovery token via Admin API and dispatch branded reset email via Resend
    const { data: linkData, error } = await adminSupabase.auth.admin.generateLink({
      type: "recovery",
      email,
    });

    if (error) {
      console.warn("[Forgot Password Warning]", error.message);
    } else if (linkData?.properties?.hashed_token) {
      const resetUrl = `${siteUrl}/api/auth/callback?token_hash=${encodeURIComponent(
        linkData.properties.hashed_token
      )}&type=recovery&next=/reset-password`;

      const userName =
        (linkData.user?.user_metadata?.full_name as string) || "Researcher";

      await sendPasswordResetEmail({
        to: email,
        name: userName,
        resetUrl,
      }).catch((err) => console.error("[Password Reset Email Error]", err));
    }

    // Always return safe friendly message (anti-enumeration)
    return NextResponse.json({
      success: true,
      message:
        "If an account is registered with this email, we have sent a link to reset your password.",
    });
  } catch (error: any) {
    console.error("[Forgot Password Error]", error);
    return NextResponse.json(
      { error: "Unable to process password reset request. Please try again." },
      { status: 500 }
    );
  }
}

