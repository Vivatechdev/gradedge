/**
 * Validates that a post-auth redirect path is a safe relative path
 * starting with a single slash (never a full URL, protocol-relative //, or /\).
 */
export function sanitizeNextPath(
  rawNext: string | null | undefined,
  fallback = "/student"
): string {
  if (!rawNext || typeof rawNext !== "string") return fallback;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  if (/^\/[^a-zA-Z0-9._~/?#&=%-]/.test(trimmed)) return fallback;
  if (trimmed.includes("://")) return fallback;
  return trimmed;
}

export function isVerifiedUser(user: any): boolean {
  if (!user) return false;
  if (user.email_confirmed_at) return true;
  if (user.app_metadata?.provider === "google") return true;
  if (
    Array.isArray(user.identities) &&
    user.identities.some((i: any) => i?.provider === "google")
  ) {
    return true;
  }
  return false;
}

