import "server-only";
import { RateLimitError } from "./errors";

/**
 * Rate limiter dengan dua mode otomatis:
 * 1. In-memory fixed-window (default lokal / single instance).
 * 2. Terdistribusi via Upstash Redis REST bila UPSTASH_REDIS_REST_URL &
 *    UPSTASH_REDIS_REST_TOKEN terpasang (disarankan di Vercel).
 */
interface Bucket {
  count: number;
  resetAt: number;
}

const globalStore = globalThis as unknown as { __rsRateLimit?: Map<string, Bucket> };
const store = (globalStore.__rsRateLimit ??= new Map<string, Bucket>());

export interface RateLimitRule {
  /** Namespace key for the bucket so endpoints never collide. */
  key?: string;
  /** Max hits per window. */
  limit: number;
  /** Window length in seconds. */
  windowSec: number;
}

export const RATE_LIMITS = {
  login: { key: "login", limit: 8, windowSec: 15 * 60 },
  loginFailures: { key: "login-fail", limit: 5, windowSec: 15 * 60 },
  register: { key: "register", limit: 5, windowSec: 60 * 60 },
  booking: { key: "booking", limit: 10, windowSec: 10 * 60 },
  upload: { key: "upload", limit: 20, windowSec: 10 * 60 },
  mutation: { key: "mut", limit: 60, windowSec: 60 },
  get: { key: "get", limit: 180, windowSec: 60 },
  geocode: { key: "geo", limit: 40, windowSec: 60 },
} satisfies Record<string, RateLimitRule & { key: string }>;

function sweep(now: number) {
  if (store.size < 5_000) return;
  for (const [key, bucket] of store) if (bucket.resetAt <= now) store.delete(key);
}

/** Count a hit (in-memory). Returns remaining hits; throws RateLimitError when exceeded. */
export function hit(key: string, rule: RateLimitRule, message?: string): number {
  const now = Date.now();
  sweep(now);
  const bucket = store.get(key);
  if (!bucket || bucket.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + rule.windowSec * 1000 });
    return rule.limit - 1;
  }
  bucket.count += 1;
  if (bucket.count > rule.limit) throw new RateLimitError(message);
  return rule.limit - bucket.count;
}

/** Check without counting (in-memory). */
export function isLimited(key: string, rule: RateLimitRule): boolean {
  const bucket = store.get(key);
  return !!bucket && bucket.resetAt > Date.now() && bucket.count >= rule.limit;
}

export function reset(key: string) {
  store.delete(key);
}

function upstashCreds() {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  return url && token ? { url, token } : null;
}

async function upstashCommand(args: (string | number)[]): Promise<unknown> {
  const creds = upstashCreds();
  if (!creds) return null;
  const res = await fetch(creds.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${creds.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(1_500),
  });
  if (!res.ok) throw new Error(`Upstash HTTP ${res.status}`);
  const data = (await res.json()) as { result?: unknown };
  return data.result;
}

export async function hitDistributed(key: string, rule: RateLimitRule, message?: string): Promise<number> {
  const creds = upstashCreds();
  if (!creds) return hit(key, rule, message);

  const redisKey = `pinjes:rl:${key}`;
  try {
    const res = await fetch(`${creds.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${creds.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, rule.windowSec, "NX"],
      ]),
      signal: AbortSignal.timeout(1_500),
    });
    if (!res.ok) throw new Error(`Upstash HTTP ${res.status}`);
    const results = (await res.json()) as { result?: number }[];
    const count = Number(results[0]?.result ?? 1);
    if (count > rule.limit) throw new RateLimitError(message);
    return Math.max(0, rule.limit - count);
  } catch (err) {
    if (err instanceof RateLimitError) throw err;
    return hit(key, rule, message);
  }
}

export async function isLimitedDistributed(key: string, rule: RateLimitRule): Promise<boolean> {
  const creds = upstashCreds();
  if (!creds) return isLimited(key, rule);
  try {
    const val = await upstashCommand(["GET", `pinjes:rl:${key}`]);
    return val !== null && Number(val) >= rule.limit;
  } catch {
    return isLimited(key, rule);
  }
}

export async function resetDistributed(key: string): Promise<void> {
  reset(key);
  if (!upstashCreds()) return;
  await upstashCommand(["DEL", `pinjes:rl:${key}`]).catch(() => {});
}

/** Test helper. */
export function __resetAllRateLimits() {
  store.clear();
}
