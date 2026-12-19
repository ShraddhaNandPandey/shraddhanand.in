/**
 * AD-14 rate limiter — sliding window, per key, in process memory
 * (single-instance dev server). Production note: replace with a durable
 * store when horizontally scaled (recorded in the production swap guide).
 */

type Window = { hits: number[]; expiresAt: number };

const MAX_WINDOWS = 10_000;
const globalStore = globalThis as unknown as { __rateWindows: Map<string, Window> | undefined };
const windows: Map<string, Window> = globalStore.__rateWindows ?? new Map();
globalStore.__rateWindows = windows;

export type RateResult = {
  ok: boolean;
  remaining: number;
  retryAfterMs: number;
};

export function rateLimit(key: string, limit: number, windowMs: number): RateResult {
  const now = Date.now();
  const win = windows.get(key) ?? { hits: [], expiresAt: now + windowMs };
  win.hits = win.hits.filter((t) => now - t < windowMs);

  if (win.hits.length >= limit) {
    const oldest = win.hits[0] ?? now;
    win.expiresAt = oldest + windowMs;
    windows.set(key, win);
    return { ok: false, remaining: 0, retryAfterMs: Math.max(1, windowMs - (now - oldest)) };
  }

  win.hits.push(now);
  win.expiresAt = now + windowMs;
  windows.set(key, win);

  // Bounded sweep using each entry's own expiresAt (never evicts active longer-window buckets)
  if (windows.size > 5000) {
    for (const [k, w] of windows) {
      if (w.expiresAt <= now) windows.delete(k);
    }
    while (windows.size > MAX_WINDOWS) {
      const oldestKey = windows.keys().next().value;
      if (oldestKey === undefined) break;
      windows.delete(oldestKey);
    }
  }

  return { ok: true, remaining: limit - win.hits.length, retryAfterMs: 0 };
}

/** Test helper — clear all windows. */
export function resetRateLimits(): void {
  windows.clear();
}

export const rateLimiter = { limit: rateLimit, reset: resetRateLimits };
