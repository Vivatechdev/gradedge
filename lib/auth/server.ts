import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { redis, createRateLimiter } from "@/lib/redis";

export type UserRole = "student" | "mentor" | "admin";

export interface UserProfile {
  id: string;
  role: UserRole;
  is_super_admin?: boolean;
  full_name: string;
  email: string;
  institution: string;
  study_level: string;
  field_of_study: string;
  timezone: string;
  marketing_opt_in: boolean;
  avatar_url?: string | null;
  notification_preferences?: Record<string, any> | null;
  terms_accepted_at?: string | null;
  terms_version?: string | null;
  profile_completed_at?: string | null;
  status: "active" | "suspended";
  created_at: string;
}

/**
 * Checks whether a student profile has all required fields:
 * study_level, field_of_study, institution, and terms_accepted_at.
 */
export function isProfileComplete(profile: Partial<UserProfile> | null | undefined): boolean {
  if (!profile) return false;
  const hasStudyLevel = Boolean(profile.study_level && profile.study_level.trim().length > 0);
  const hasFieldOfStudy = Boolean(profile.field_of_study && profile.field_of_study.trim().length > 0);
  const hasInstitution = Boolean(profile.institution && profile.institution.trim().length > 0);
  const hasTerms = Boolean(profile.terms_accepted_at || profile.profile_completed_at);
  return hasStudyLevel && hasFieldOfStudy && hasInstitution && hasTerms;
}

/**
 * Server-side helper: Require an authenticated user.
 * Redirects unauthenticated visitors to /login with a returnTo query param.
 */
export async function requireUser(returnTo?: string): Promise<{
  user: any;
  profile: UserProfile | null;
}> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (supabaseUrl && supabaseAnonKey) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (!error && user) {
        // Fetch role and profile details
        const { data: profile } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();

        return { user, profile: (profile as UserProfile) || null };
      }
    } catch {
      // Fall through to mock session
    }
  }

  // Real Supabase Auth required — no mock session fallback.
  const query = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : "";
  redirect(`/login${query}`);
}

/**
 * Server-side helper: Require a specific user role (or one of multiple allowed roles).
 * Never relies on client-side state alone.
 */
export async function requireRole(
  allowedRoles: UserRole | UserRole[],
  returnTo?: string
): Promise<{ user: any; profile: UserProfile }> {
  const { user, profile } = await requireUser(returnTo);

  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // In test/mock mode without active Supabase credentials, allow seamless switching between portals
  if ((!supabaseUrl || !supabaseAnonKey) && profile && !roles.includes(profile.role)) {
    profile.role = roles[0];
  }

  if (!profile || !roles.includes(profile.role)) {
    // If user's role is not in allowedRoles, redirect to /login with returnTo
    const query = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : "";
    redirect(`/login${query}`);
  }

  // If role is student, ensure profile is complete
  if (profile.role === "student" && !isProfileComplete(profile)) {
    const dest = returnTo || "/student";
    redirect(`/complete-profile?returnTo=${encodeURIComponent(dest)}`);
  }

  // If user is admin, enforce 8-hour inactivity session check
  if (profile.role === "admin") {
    const cookieStore = await cookies();
    const lastActive = cookieStore.get("admin_last_active")?.value;
    const now = Date.now();
    const EIGHT_HOURS_MS = 8 * 60 * 60 * 1000;

    if (lastActive && now - parseInt(lastActive, 10) > EIGHT_HOURS_MS) {
      redirect("/login?reason=session_expired");
    }
  }

  return { user, profile };
}

const DEFAULT_SUPER_ADMIN_EMAIL = "musayefreedom@gmail.com";

/**
 * Returns true if the given profile belongs to the designated Super Admin.
 */
export function isSuperAdminProfile(
  profile: Partial<UserProfile> | null | undefined
): boolean {
  if (!profile || profile.role !== "admin") return false;
  if (profile.is_super_admin) return true;
  const superAdminEmail = (
    process.env.SUPER_ADMIN_EMAIL || DEFAULT_SUPER_ADMIN_EMAIL
  )
    .toLowerCase()
    .trim();
  return Boolean(profile.email && profile.email.toLowerCase().trim() === superAdminEmail);
}

/**
 * Server-side helper: Require the designated Super Admin.
 * Regular admins are redirected to /admin.
 */
export async function requireSuperAdmin(returnTo?: string): Promise<{
  user: any;
  profile: UserProfile;
}> {
  const { user, profile } = await requireRole("admin", returnTo);
  if (!isSuperAdminProfile(profile)) {
    redirect("/admin");
  }
  return { user, profile };
}

/**
 * General In-memory Rate Limiter (sliding 15-minute window)
 * Applied to login, register, forgot-password, and resend-verification.
 */
interface RateLimitRecord {
  attempts: number;
  firstAttempt: number;
  blockedUntil?: number;
}

const rateLimitBuckets = new Map<string, RateLimitRecord>();
const slidingLimiters = new Map<string, ReturnType<typeof createRateLimiter>>();

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const BLOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes block

/**
 * Distributed sliding-window rate limiter backed by @upstash/ratelimit (with in-memory fallback).
 * Checks AND consumes 1 request atomically.
 */
export async function consumeRateLimit(
  action: string,
  identifier: string,
  maxAttempts: number = MAX_ATTEMPTS,
  windowMs: number = WINDOW_MS
): Promise<{
  allowed: boolean;
  remainingAttempts: number;
  retryAfterSeconds?: number;
}> {
  const cleanId = identifier.toLowerCase().trim();
  const windowSeconds = Math.max(1, Math.round(windowMs / 1000));
  const limiterKey = `${action}:${maxAttempts}:${windowSeconds}`;

  if (redis) {
    try {
      let limiter = slidingLimiters.get(limiterKey);
      if (!limiter) {
        limiter = createRateLimiter(action, maxAttempts, `${windowSeconds} s`);
        if (limiter) slidingLimiters.set(limiterKey, limiter);
      }
      if (limiter) {
        const res = await limiter.limit(cleanId);
        return {
          allowed: res.success,
          remainingAttempts: res.remaining,
          retryAfterSeconds: res.success
            ? undefined
            : Math.max(1, Math.ceil((res.reset - Date.now()) / 1000)),
        };
      }
    } catch (err) {
      console.warn("[Redis Ratelimit Fallback]", err);
    }
  }

  const check = await checkRateLimit(action, identifier, maxAttempts, windowMs);
  if (check.allowed) {
    await recordFailedAttempt(action, identifier, maxAttempts, windowMs, windowMs);
  }
  return check;
}

export async function checkRateLimit(
  action: string,
  identifier: string,
  maxAttempts: number = MAX_ATTEMPTS,
  windowMs: number = WINDOW_MS
): Promise<{
  allowed: boolean;
  remainingAttempts: number;
  retryAfterSeconds?: number;
}> {
  const cleanKey = `${action}:${identifier.toLowerCase().trim()}`;

  if (redis) {
    try {
      const redisKey = `gradedge:rl:attempts:${cleanKey}`;
      const [count, ttl] = await Promise.all([
        redis.get<number>(redisKey),
        redis.ttl(redisKey),
      ]);
      const attempts = Number(count || 0);
      if (attempts >= maxAttempts) {
        return {
          allowed: false,
          remainingAttempts: 0,
          retryAfterSeconds: ttl > 0 ? ttl : Math.ceil(windowMs / 1000),
        };
      }
      return {
        allowed: true,
        remainingAttempts: Math.max(0, maxAttempts - attempts),
      };
    } catch (err) {
      console.warn("[Redis checkRateLimit Fallback]", err);
    }
  }

  const now = Date.now();
  const record = rateLimitBuckets.get(cleanKey);

  if (!record) {
    return { allowed: true, remainingAttempts: maxAttempts };
  }

  // Check if currently blocked
  if (record.blockedUntil && record.blockedUntil > now) {
    const retryAfter = Math.ceil((record.blockedUntil - now) / 1000);
    return {
      allowed: false,
      remainingAttempts: 0,
      retryAfterSeconds: retryAfter,
    };
  }

  // Reset if window has elapsed
  if (now - record.firstAttempt > windowMs) {
    rateLimitBuckets.delete(cleanKey);
    return { allowed: true, remainingAttempts: maxAttempts };
  }

  const remaining = Math.max(0, maxAttempts - record.attempts);
  return {
    allowed: remaining > 0,
    remainingAttempts: remaining,
  };
}

export async function recordFailedAttempt(
  action: string,
  identifier: string,
  maxAttempts: number = MAX_ATTEMPTS,
  windowMs: number = WINDOW_MS,
  blockDurationMs: number = BLOCK_DURATION_MS
): Promise<void> {
  const cleanKey = `${action}:${identifier.toLowerCase().trim()}`;

  if (redis) {
    try {
      const redisKey = `gradedge:rl:attempts:${cleanKey}`;
      const attempts = await redis.incr(redisKey);
      const ttlSeconds = Math.max(
        1,
        Math.ceil((attempts >= maxAttempts ? blockDurationMs : windowMs) / 1000)
      );
      if (attempts === 1 || attempts === maxAttempts) {
        await redis.expire(redisKey, ttlSeconds);
      }
      return;
    } catch (err) {
      console.warn("[Redis recordFailedAttempt Fallback]", err);
    }
  }

  const now = Date.now();
  const record = rateLimitBuckets.get(cleanKey);

  if (!record || now - record.firstAttempt > windowMs) {
    rateLimitBuckets.set(cleanKey, {
      attempts: 1,
      firstAttempt: now,
    });
    return;
  }

  record.attempts += 1;
  if (record.attempts >= maxAttempts) {
    record.blockedUntil = now + blockDurationMs;
  }
  rateLimitBuckets.set(cleanKey, record);
}

export async function resetRateLimit(action: string, identifier: string): Promise<void> {
  const cleanKey = `${action}:${identifier.toLowerCase().trim()}`;
  rateLimitBuckets.delete(cleanKey);
  if (redis) {
    try {
      await redis.del(`gradedge:rl:attempts:${cleanKey}`);
    } catch {
      // Ignore transient Redis error on reset
    }
  }
}

// Backward-compatible wrappers for login
export async function checkLoginRateLimit(identifier: string) {
  return checkRateLimit("login", identifier);
}

export async function recordFailedLoginAttempt(identifier: string) {
  return recordFailedAttempt("login", identifier);
}

export async function resetLoginRateLimit(identifier: string) {
  return resetRateLimit("login", identifier);
}
