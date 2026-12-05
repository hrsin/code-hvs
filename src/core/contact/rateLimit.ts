/**
 * Sliding-window rate limiter (Brief §11), per key (the client IP). Keeps each key's recent hit
 * times; a hit is allowed while fewer than `limit` fall inside the last `windowMs`. In memory,
 * so on Vercel each warm function instance counts on its own and a cold start forgets: enough
 * to blunt a burst from one client, not a distributed attack. ADR-030 records the swap to a
 * shared store (Vercel KV / Upstash) behind the same `check` signature.
 */

export interface RateLimitDecision {
  allowed: boolean;
  /** Hits left in the current window after this one. */
  remaining: number;
  /** When denied: ms until the oldest hit leaves the window. */
  retryAfterMs: number;
}

export interface RateLimiter {
  check(key: string): RateLimitDecision;
  reset(): void;
}

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
  now?: () => number;
  /** Bound on tracked keys; the least recently seen key is dropped first. */
  maxKeys?: number;
}

/** Defaults for the contact route: 5 messages per 10 minutes per client. */
export const CONTACT_RATE_LIMIT = { limit: 5, windowMs: 10 * 60_000 } as const;

export function createRateLimiter(opts: RateLimitOptions): RateLimiter {
  const { limit, windowMs, now = Date.now, maxKeys = 10_000 } = opts;
  const hits = new Map<string, number[]>();

  return {
    check(key) {
      const t = now();
      const recent = (hits.get(key) ?? []).filter((h) => t - h < windowMs);
      hits.delete(key); // re-insert below: Map order doubles as least-recently-seen order
      if (recent.length >= limit) {
        hits.set(key, recent);
        return { allowed: false, remaining: 0, retryAfterMs: windowMs - (t - recent[0]!) };
      }
      recent.push(t);
      hits.set(key, recent);
      if (hits.size > maxKeys) hits.delete(hits.keys().next().value!);
      return { allowed: true, remaining: limit - recent.length, retryAfterMs: 0 };
    },
    reset() {
      hits.clear();
    },
  };
}
