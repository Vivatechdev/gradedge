import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { isProfileComplete } from "@/lib/auth/server";
import { sanitizeNextPath } from "@/lib/auth/redirects";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const otpType = searchParams.get("type") as
    | "signup"
    | "recovery"
    | "magiclink"
    | "invite"
    | "email_change"
    | null;
  const next = searchParams.get("next");
  const baseUrl = origin || process.env.NEXT_PUBLIC_SITE_URL || "https://getgradedge.com";

  let authenticatedUser: any = null;
  const supabase = await createClient();

  if (tokenHash && otpType) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType,
    });
    if (!error && data?.user) {
      authenticatedUser = data.user;
    }
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data?.user) {
      authenticatedUser = data.user;
    }
  }

  if (authenticatedUser) {
    const user = authenticatedUser;

      let { data: existingProfile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (!existingProfile && user.email) {
        const { data: profileByEmail } = await supabase
          .from("profiles")
          .select("*")
          .eq("email", user.email)
          .maybeSingle();

        if (profileByEmail) {

          await supabase
            .from("profiles")
            .update({ id: user.id })
            .eq("email", user.email);
          existingProfile = { ...profileByEmail, id: user.id };
        }
      }

      const fullName =
        existingProfile?.full_name ||
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email?.split("@")[0] ||
        "Scholar";

      if (!existingProfile) {

        const { data: newProfile } = await supabase
          .from("profiles")
          .upsert(
            {
              id: user.id,
              role: "student",
              full_name: fullName,
              email: user.email!,
              institution: "",
              study_level: "",
              field_of_study: "",
              timezone: "UTC",
              marketing_opt_in: false,
              status: "active",
            },
            { onConflict: "id" }
          )
          .select()
          .single();

        existingProfile = newProfile;
      }

      const userRole = existingProfile?.role || "student";

      if (userRole === "admin") {
        const cookieStore = await cookies();
        cookieStore.set("admin_last_active", String(Date.now()), {
          path: "/",
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
        });
      }

      const profileCompleted = isProfileComplete(existingProfile);
      const safeNext = sanitizeNextPath(next, "/student");

      if (userRole === "student" && !profileCompleted) {
        return NextResponse.redirect(`${baseUrl}/complete-profile?returnTo=${encodeURIComponent(safeNext)}`);
      }

      if (next && safeNext !== "/student") {
        const allowNext =
          safeNext.startsWith("/reset-password") ||
          (userRole === "admin" && safeNext.startsWith("/admin")) ||
          (userRole === "mentor" && safeNext.startsWith("/mentor")) ||
          (userRole === "student" && !safeNext.startsWith("/admin") && !safeNext.startsWith("/mentor"));
        if (allowNext) {
          return NextResponse.redirect(`${baseUrl}${safeNext}`);
        }
      }

      if (userRole === "admin") {
        return NextResponse.redirect(`${baseUrl}/admin`);
      } else if (userRole === "mentor") {
        return NextResponse.redirect(`${baseUrl}/mentor`);
      } else {
        return NextResponse.redirect(`${baseUrl}/student`);
      }
  }

  return NextResponse.redirect(`${baseUrl}/login?error=auth_callback_failed`);
}

