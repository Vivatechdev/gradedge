import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

/**
 * Serverless Upstash Redis client (HTTP-based, safe for Vercel / Edge / Next.js).
 * Returns null if UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN are not yet configured.
 */
export const redis =
  url && token
    ? new Redis({
        url,
        token,
        enableAutoPipelining: true,
      })
    : null;

/**
 * Helper to obtain a configured Redis client or throw loudly when required.
 */
export function getRedisClient(): Redis {
  if (!redis) {
    throw new Error(
      "Upstash Redis is not configured. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN."
    );
  }
  return redis;
}

/**
 * Factory for Upstash Ratelimit sliding-window limiters backed by Redis.
 */
export function createRateLimiter(
  prefix: string,
  requests: number,
  window: Parameters<typeof Ratelimit.slidingWindow>[1]
): Ratelimit | null {
  if (!redis) return null;
  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(requests, window),
    prefix: `gradedge:rl:${prefix}`,
    analytics: true,
  });
}
