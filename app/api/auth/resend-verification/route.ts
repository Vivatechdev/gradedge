import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { ResendVerificationSchema } from "@/lib/validators";
import { checkRateLimit, recordFailedAttempt } from "@/lib/auth/server";
import { sanitizeNextPath } from "@/lib/auth/redirects";
import { sendVerificationEmail } from "@/lib/email";

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const result = ResendVerificationSchema.safeParse(json);

    if (!result.success) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    const { email } = result.data;

    // Rate limit resend verification (e.g. max 3 requests per 15 mins)
    const rateLimit = await checkRateLimit("resend-verification", email, 3, 15 * 60 * 1000);
    if (!rateLimit.allowed) {
      const minutes = Math.ceil((rateLimit.retryAfterSeconds || 900) / 60);
      return NextResponse.json(
        {
          error: `Please wait ${minutes} minute${
            minutes === 1 ? "" : "s"
          } before requesting another verification email.`,
        },
        { status: 429 }
      );
    }

    await recordFailedAttempt("resend-verification", email, 3, 15 * 60 * 1000);

    const adminSupabase = createServiceRoleClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://getgradedge.com";
    const safeNext = sanitizeNextPath(json.next, "/student");

    const { data: linkData, error } = await adminSupabase.auth.admin.generateLink({
      type: "magiclink",
      email,
    });

    if (error) {
      console.warn("[Resend Verification Warning]", error.message);
    } else if (linkData?.properties?.hashed_token && !linkData.user?.email_confirmed_at) {
      const verificationUrl = `${siteUrl}/api/auth/callback?token_hash=${encodeURIComponent(
        linkData.properties.hashed_token
      )}&type=magiclink&next=${encodeURIComponent(safeNext)}`;

      const userName =
        (linkData.user?.user_metadata?.full_name as string) || "Researcher";

      await sendVerificationEmail({
        to: email,
        name: userName,
        verifyUrl: verificationUrl,
      }).catch((err) => console.error("[Resend Verification Email Error]", err));
    }

    // Always return safe neutral success
    return NextResponse.json({
      success: true,
      message: "If your account is pending verification, a new confirmation link has been sent.",
    });
  } catch (error: any) {
    console.error("[Resend Verification Error]", error);
    return NextResponse.json(
      { error: "Unable to send verification email. Please try again." },
      { status: 500 }
    );
  }
}

