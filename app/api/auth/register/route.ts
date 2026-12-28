import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { RegisterSchema } from "@/lib/validators";
import { checkRateLimit, recordFailedAttempt } from "@/lib/auth/server";
import { sanitizeNextPath } from "@/lib/auth/redirects";
import { sendVerificationEmail } from "@/lib/email";

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const result = RegisterSchema.safeParse(json);

    if (!result.success) {
      const firstError = result.error.issues[0]?.message || "Invalid registration information.";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const {
      full_name,
      email,
      password,
      study_level,
      institution,
      field_of_study,
      phone,
      country,
      research_stage,
      primary_goal,
      target_timeline,
      referral_source,
      timezone,
      terms_accepted,
      terms_version,
      marketing_opt_in,
    } = result.data;

    const onboardingDetails = {
      country,
      research_stage,
      primary_goal,
      target_timeline,
      referral_source: referral_source || "",
    };

    // 1. Rate limiting on registration (5 attempts per 15 mins)
    const rateLimit = await checkRateLimit("register", email);
    if (!rateLimit.allowed) {
      const minutes = Math.ceil((rateLimit.retryAfterSeconds || 900) / 60);
      return NextResponse.json(
        {
          error: `Too many registration attempts. Please wait ${minutes} minute${
            minutes === 1 ? "" : "s"
          } before trying again.`,
        },
        { status: 429 }
      );
    }

    const adminSupabase = createServiceRoleClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://getgradedge.com";
    const safeNext = sanitizeNextPath(json.next, "/student");

    // 2. Generate signup user & verification token via Admin API (bypasses Supabase default localhost mailer)
    const { data: linkData, error: authError } = await adminSupabase.auth.admin.generateLink({
      type: "signup",
      email,
      password,
      options: {
        data: {
          full_name,
          study_level,
          institution,
          field_of_study,
          phone: phone || "",
          onboarding: onboardingDetails,
          timezone: timezone || "UTC",
          marketing_opt_in,
        },
      },
    });

    if (authError) {
      await recordFailedAttempt("register", email);

      if (
        authError.message.toLowerCase().includes("already registered") ||
        authError.message.toLowerCase().includes("unique constraint") ||
        authError.message.toLowerCase().includes("already been registered")
      ) {
        // Check if existing user is still unconfirmed; if so, resend a fresh verification link
        const { data: existingProfile } = await adminSupabase
          .from("profiles")
          .select("id")
          .eq("email", email)
          .maybeSingle();

        let isConfirmed = false;
        if (existingProfile?.id) {
          const { data: existingAuthUser } = await adminSupabase.auth.admin.getUserById(
            existingProfile.id
          );
          isConfirmed = Boolean(existingAuthUser?.user?.email_confirmed_at);
        }

        if (!isConfirmed) {
          const { data: retryLinkData, error: retryError } =
            await adminSupabase.auth.admin.generateLink({
              type: "magiclink",
              email,
            });

          const retryToken = retryLinkData?.properties?.hashed_token;
          if (!retryError && retryToken) {
            const retryUrl = `${siteUrl}/api/auth/callback?token_hash=${encodeURIComponent(
              retryToken
            )}&type=magiclink&next=${encodeURIComponent(safeNext)}`;

            const emailRes = await sendVerificationEmail({
              to: email,
              name: full_name,
              verifyUrl: retryUrl,
            });

            if (!emailRes.success) {
              console.error("[Verification Resend Email Error]", emailRes.error);
              return NextResponse.json(
                { error: "Unable to send verification email. Please try again later." },
                { status: 502 }
              );
            }
          }
        }

        return NextResponse.json({
          success: true,
          requiresVerification: true,
          redirectTo: `/verify-email?email=${encodeURIComponent(email)}&next=${encodeURIComponent(safeNext)}`,
          message: "Please check your email to complete registration.",
        });
      }

      return NextResponse.json(
        { error: authError.message || "Failed to create account. Please try again." },
        { status: 400 }
      );
    }

    const user = linkData?.user;
    const hashedToken = linkData?.properties?.hashed_token;
    const nowIso = new Date().toISOString();

    if (user) {
      // 3. Upsert public.profiles with role = 'student' and completed profile details
      await adminSupabase.from("profiles").upsert(
        {
          id: user.id,
          role: "student",
          full_name,
          email,
          institution,
          study_level,
          field_of_study,
          phone: phone || null,
          notification_preferences: {
            onboarding: onboardingDetails,
          },
          timezone: timezone || "UTC",
          marketing_opt_in: !!marketing_opt_in,
          terms_accepted_at: nowIso,
          terms_version: terms_version || "1.0",
          profile_completed_at: nowIso,
          status: "active",
        },
        { onConflict: "id" }
      );

      // 4. Send branded verification email via Resend pointing directly to production domain
      if (hashedToken) {
        const verificationUrl = `${siteUrl}/api/auth/callback?token_hash=${encodeURIComponent(
          hashedToken
        )}&type=signup&next=${encodeURIComponent(safeNext)}`;

        const emailRes = await sendVerificationEmail({
          to: email,
          name: full_name,
          verifyUrl: verificationUrl,
        });

        if (!emailRes.success) {
          console.error("[Verification Email Error]", emailRes.error);
          return NextResponse.json(
            {
              error:
                "Account created, but we could not send your verification email. Please try again or contact support.",
            },
            { status: 502 }
          );
        }
      }
    }

    return NextResponse.json({
      success: true,
      requiresVerification: true,
      redirectTo: `/verify-email?email=${encodeURIComponent(email)}&next=${encodeURIComponent(safeNext)}`,
      user: {
        id: user?.id,
        email: user?.email,
      },
    });
  } catch (error: any) {
    console.error("[Register Error]", error);
    return NextResponse.json(
      { error: "An unexpected error occurred during registration. Please try again." },
      { status: 500 }
    );
  }
}
