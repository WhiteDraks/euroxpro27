import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// ============================================================
// Admin authentication: a single shared password (ADMIN_PASSWORD).
// The session cookie holds its issue time signed with a key derived from
// the password, so sessions expire after SESSION_MAX_AGE and changing the
// password in the environment logs every open session out.
// ============================================================

export const ADMIN_COOKIE = "euroxpro_admin";
// Two days: a copied cookie can't be revoked before it expires (the
// session is stateless), so it should not live long.
const SESSION_MAX_AGE = 60 * 60 * 24 * 2;
// Shorter passwords are still accepted, but the editor shows a warning.
export const MIN_ADMIN_PASSWORD = 16;

export function isWeakAdminPassword() {
  return (process.env.ADMIN_PASSWORD ?? "").length < MIN_ADMIN_PASSWORD;
}

function signingKey(password: string) {
  return createHmac("sha256", password).update("euroxpro-admin-session-v2").digest();
}

function sign(issuedAt: string, password: string) {
  return createHmac("sha256", signingKey(password)).update(issuedAt).digest("hex");
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function isAdminConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD);
}

export function checkPassword(candidate: string) {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return false;
  // Compare fixed-length digests so the check takes the same time for any input.
  const digest = (value: string) => createHmac("sha256", "euroxpro-admin-check").update(value).digest("hex");
  return safeEqual(digest(candidate), digest(password));
}

export async function isAuthenticated() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return false;
  const token = (await cookies()).get(ADMIN_COOKIE)?.value ?? "";
  const [issuedAt, signature] = token.split(".");
  if (!issuedAt || !signature || !/^\d{10}$/.test(issuedAt)) return false;
  const age = Math.floor(Date.now() / 1000) - Number(issuedAt);
  if (age < -60 || age > SESSION_MAX_AGE) return false;
  return safeEqual(signature, sign(issuedAt, password));
}

export async function startSession() {
  const password = process.env.ADMIN_PASSWORD!;
  const issuedAt = String(Math.floor(Date.now() / 1000));
  (await cookies()).set(ADMIN_COOKIE, `${issuedAt}.${sign(issuedAt, password)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

// Rejects state-changing requests sent from another site. The strict
// SameSite cookie already blocks most of these; this is a second lock.
export function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") !== "cross-site";
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function clientIp(request: Request) {
  return (
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

// Security events go to the Vercel function log as one JSON line each,
// so they can be searched there ("security"). The address is shortened
// (last part dropped): enough to spot a pattern, less personal data.
export function securityLog(event: string, request: Request, extra: Record<string, unknown> = {}) {
  const ip = clientIp(request);
  const masked = ip.includes(":") ? ip.split(":").slice(0, 3).join(":") + "::" : ip.replace(/\.\d+$/, ".0");
  console.warn(
    JSON.stringify({
      security: event,
      at: new Date().toISOString(),
      ip: masked,
      path: new URL(request.url).pathname,
      ua: (request.headers.get("user-agent") ?? "").slice(0, 120),
      ...extra,
    })
  );
}

// ------------------------------------------------------------ guessing brake
// Wrong passwords per address: 5 tries in 15 minutes. When the site has an
// Upstash Redis database (KV_REST_API_URL/TOKEN or UPSTASH_REDIS_REST_URL/
// TOKEN), the count is shared by every server instance and there is also a
// cap for all addresses together, which slows a guesser that rotates
// addresses. Without one, each instance counts on its own.
const MAX_FAILURES = 5;
const MAX_FAILURES_ALL = 100;
const WINDOW_SEC = 15 * 60;
const WINDOW_MS = WINDOW_SEC * 1000;
const failures = new Map<string, { count: number; since: number }>();

const redisUrl = () => process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
const redisToken = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";

async function redis(commands: (string | number)[][]): Promise<unknown[] | null> {
  if (!redisUrl() || !redisToken()) return null;
  try {
    const res = await fetch(redisUrl() + "/pipeline", {
      method: "POST",
      headers: { authorization: `Bearer ${redisToken()}`, "content-type": "application/json" },
      body: JSON.stringify(commands),
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = (await res.json()) as { result?: unknown; error?: string }[];
    return data.map((d) => d.result);
  } catch (error) {
    // Storage trouble must not lock the editors out: fall back to memory.
    console.error("[admin] lockout storage", (error as Error).message);
    return null;
  }
}

const ipKey = (ip: string) => "adm:lf:" + createHmac("sha256", "euroxpro-ip").update(ip).digest("hex").slice(0, 24);

function memoryLocked(ip: string) {
  const entry = failures.get(ip);
  if (!entry) return false;
  if (Date.now() - entry.since > WINDOW_MS) {
    failures.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

function memoryRecord(ip: string) {
  const now = Date.now();
  const entry = failures.get(ip);
  if (!entry || now - entry.since > WINDOW_MS) failures.set(ip, { count: 1, since: now });
  else entry.count += 1;
  // Drop only expired entries, so a full table never lifts an active lock.
  if (failures.size > 5000) {
    for (const [key, value] of failures) {
      if (now - value.since > WINDOW_MS) failures.delete(key);
    }
  }
}

// Counts this attempt before the password is checked and answers whether it
// is over the limit. Counting first (one atomic INCR) means a burst of
// parallel guesses can't all slip in before the first failure is recorded.
// A correct password clears the count (clearFailures).
export async function takeAttempt(ip: string): Promise<{ locked: boolean; scope?: "ip" | "all" }> {
  if (memoryLocked(ip)) return { locked: true, scope: "ip" };
  memoryRecord(ip);
  const key = ipKey(ip);
  const r = await redis([
    ["INCR", key],
    ["EXPIRE", key, WINDOW_SEC, "NX"],
    ["GET", "adm:lf:all"],
  ]);
  if (!r) return { locked: false };
  if (Number(r[0]) > MAX_FAILURES) return { locked: true, scope: "ip" };
  if (Number(r[2]) >= MAX_FAILURES_ALL) return { locked: true, scope: "all" };
  return { locked: false };
}

// A wrong password also counts toward the cap for all addresses.
export async function recordFailure() {
  await redis([
    ["INCR", "adm:lf:all"],
    ["EXPIRE", "adm:lf:all", WINDOW_SEC, "NX"],
  ]);
}

export async function clearFailures(ip: string) {
  failures.delete(ip);
  await redis([["DEL", ipKey(ip)]]);
}
