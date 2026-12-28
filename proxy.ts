import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import {
  CURRENCY_COOKIE_NAME,
  DEFAULT_CURRENCY,
  isSupportedCurrency,
  resolveCurrencyFromCountry,
  SupportedCurrency,
} from "@/lib/currency/config";
import { sanitizeNextPath, isVerifiedUser } from "@/lib/auth/redirects";

function applyCurrencyHeaders(request: NextRequest, res: NextResponse): NextResponse {
  const existingCookie = request.cookies.get(CURRENCY_COOKIE_NAME)?.value;
  let resolvedCurrency: SupportedCurrency = DEFAULT_CURRENCY;

  if (existingCookie && (existingCookie.toUpperCase() === "NGN" || existingCookie.toUpperCase() === "USD")) {
    resolvedCurrency = existingCookie.toUpperCase() as SupportedCurrency;
  } else {
    const country =
      request.headers.get("x-vercel-ip-country") ||
      request.headers.get("cf-ipcountry") ||
      request.headers.get("x-country");

    if (country) {
      resolvedCurrency = resolveCurrencyFromCountry(country);
      res.cookies.set({
        name: CURRENCY_COOKIE_NAME,
        value: resolvedCurrency,
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
        httpOnly: false,
      });
    }
  }

  res.headers.set("x-gradedge-currency", resolvedCurrency);
  res.headers.append("Vary", "Cookie");
  res.headers.append("Vary", "x-vercel-ip-country");
  res.headers.append("Vary", "cf-ipcountry");
  return res;
}

export default async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  let user: any = null;
  let role: string = "student";
  let isProfileCompleted: boolean = true;

  if (supabaseUrl && supabaseAnonKey) {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    });

    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    user = authUser;

    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role, status, study_level, field_of_study, institution, terms_accepted_at, profile_completed_at")
        .eq("id", user.id)
        .single();

      role = profile?.role || "student";

      const hasStudyLevel = Boolean(profile?.study_level && profile.study_level.trim().length > 0);
      const hasFieldOfStudy = Boolean(profile?.field_of_study && profile.field_of_study.trim().length > 0);
      const hasInstitution = Boolean(profile?.institution && profile.institution.trim().length > 0);
      const hasTerms = Boolean(profile?.terms_accepted_at || profile?.profile_completed_at);

      isProfileCompleted = hasStudyLevel && hasFieldOfStudy && hasInstitution && hasTerms;
    }
  }

  // No mock session cookie fallback: real Supabase Auth is strictly required.

  // Handle /complete-profile route
  if (pathname.startsWith("/complete-profile")) {
    if (!user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("returnTo", pathname + search);
      return NextResponse.redirect(loginUrl);
    }
    // If student already has a complete profile, send to /student (prevent open redirects)
    if (role === "student" && isProfileCompleted) {
      const safeDest = sanitizeNextPath(request.nextUrl.searchParams.get("returnTo"), "/student");
      return NextResponse.redirect(new URL(safeDest, request.url));
    }
    return applyCurrencyHeaders(request, response);
  }

  // Handle /book route protection: requires logged-in user + verified email + complete profile
  if (pathname === "/book" || pathname.startsWith("/book/")) {
    if (!user) {
      const registerUrl = new URL("/register", request.url);
      registerUrl.searchParams.set("next", "/book");
      registerUrl.searchParams.set("reason", "book");
      return NextResponse.redirect(registerUrl);
    }

    if (!isVerifiedUser(user)) {
      const verifyUrl = new URL("/verify-email", request.url);
      if (user.email) verifyUrl.searchParams.set("email", user.email);
      verifyUrl.searchParams.set("next", "/book");
      return NextResponse.redirect(verifyUrl);
    }

    if (role === "student" && !isProfileCompleted) {
      const completeUrl = new URL("/complete-profile", request.url);
      completeUrl.searchParams.set("returnTo", "/book");
      return NextResponse.redirect(completeUrl);
    }

    return applyCurrencyHeaders(request, response);
  }

  // Handle /mentor-apply and /mentor-application route protection
  if (pathname.startsWith("/mentor-apply") || pathname.startsWith("/mentor-application")) {
    if (!user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("returnTo", "/mentor-apply");
      return NextResponse.redirect(loginUrl);
    }

    if (!isVerifiedUser(user)) {
      const verifyUrl = new URL("/verify-email", request.url);
      if (user.email) verifyUrl.searchParams.set("email", user.email);
      verifyUrl.searchParams.set("next", "/mentor-apply");
      return NextResponse.redirect(verifyUrl);
    }

    return applyCurrencyHeaders(request, response);
  }

  const isProtectedPath =
    pathname.startsWith("/student") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/mentor") ||
    pathname.startsWith("/supervisor");

  if (!isProtectedPath) {
    return applyCurrencyHeaders(request, response);
  }

  // 1. Unauthenticated visitors accessing protected routes are redirected to /login with returnTo
  if (!user) {
    const returnPath = pathname + search;
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("returnTo", returnPath);
    return NextResponse.redirect(loginUrl);
  }

  // 2. Admin routes protection
  if (pathname.startsWith("/admin")) {
    if (role !== "admin") {
      // If not currently signed in as admin, redirect to login with returnTo=/admin
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("returnTo", pathname + search);
      return NextResponse.redirect(loginUrl);
    }

    // Check admin session inactivity timeout (8 hours)
    const lastActive = request.cookies.get("admin_last_active")?.value;
    const now = Date.now();
    const EIGHT_HOURS_MS = 8 * 60 * 60 * 1000;

    if (lastActive && now - parseInt(lastActive, 10) > EIGHT_HOURS_MS) {
      // Inactivity timeout: expire session and redirect
      const timeoutUrl = new URL("/login", request.url);
      timeoutUrl.searchParams.set("reason", "session_expired");
      const redirectResponse = NextResponse.redirect(timeoutUrl);
      redirectResponse.cookies.delete("admin_last_active");
      return redirectResponse;
    }

    // Refresh last active timestamp
    response.cookies.set("admin_last_active", String(now), {
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });
  }

  // 3. Mentor routes protection
  if (pathname.startsWith("/mentor")) {
    if (role !== "mentor" && role !== "admin") {
      return NextResponse.redirect(new URL("/student", request.url));
    }
  }

  // 4. Student routes protection
  if (pathname.startsWith("/student")) {
    if (role === "mentor") {
      return NextResponse.redirect(new URL("/mentor", request.url));
    }

    // Check profile completeness: if missing required fields, redirect to /complete-profile
    if (role === "student" && !isProfileCompleted) {
      const returnPath = pathname + search;
      const completeUrl = new URL("/complete-profile", request.url);
      completeUrl.searchParams.set("returnTo", returnPath);
      return NextResponse.redirect(completeUrl);
    }
  }

  return applyCurrencyHeaders(request, response);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - images, svg, icons
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
