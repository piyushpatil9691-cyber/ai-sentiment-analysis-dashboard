import "server-only";

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
  retryAfterSeconds: number;
}

interface BucketEntry {
  timestamps: number[];
}

// Per-instance sliding-window limiter. Swap this Map for Redis if running multi-instance.
const store = new Map<string, BucketEntry>();

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX_REQUESTS = 20;
const MAX_TRACKED_KEYS = 2_000;

function readPositiveInt(envValue: string | undefined, fallback: number): number {
  if (!envValue) return fallback;
  const parsed = Number.parseInt(envValue, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function extractClientIdentifier(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "anonymous-local-client";
}

export function checkRateLimit(
  clientKey: string,
  nowMs: number = Date.now(),
  options?: { maxRequests?: number; windowMs?: number }
): RateLimitDecision {
  const maxRequests =
    options?.maxRequests ??
    readPositiveInt(process.env.RATE_LIMIT_MAX_REQUESTS, DEFAULT_MAX_REQUESTS);
  const windowMs =
    options?.windowMs ??
    readPositiveInt(process.env.RATE_LIMIT_WINDOW_MS, DEFAULT_WINDOW_MS);

  const windowStart = nowMs - windowMs;

  if (store.size > MAX_TRACKED_KEYS) {
    for (const [key, entry] of store.entries()) {
      const recent = entry.timestamps.filter((ts) => ts > windowStart);
      if (recent.length === 0) {
        store.delete(key);
      } else {
        entry.timestamps = recent;
      }
    }
  }

  const existing = store.get(clientKey);
  const recentTimestamps = existing
    ? existing.timestamps.filter((ts) => ts > windowStart)
    : [];

  if (recentTimestamps.length >= maxRequests) {
    const oldestInWindow = recentTimestamps[0] ?? nowMs;
    const resetAtMs = oldestInWindow + windowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((resetAtMs - nowMs) / 1000)
    );
    store.set(clientKey, { timestamps: recentTimestamps });
    return {
      allowed: false,
      limit: maxRequests,
      remaining: 0,
      resetAtMs,
      retryAfterSeconds,
    };
  }

  recentTimestamps.push(nowMs);
  store.set(clientKey, { timestamps: recentTimestamps });

  const oldestInWindow = recentTimestamps[0] ?? nowMs;
  const resetAtMs = oldestInWindow + windowMs;

  return {
    allowed: true,
    limit: maxRequests,
    remaining: Math.max(0, maxRequests - recentTimestamps.length),
    resetAtMs,
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitStoreForTests(): void {
  store.clear();
}
