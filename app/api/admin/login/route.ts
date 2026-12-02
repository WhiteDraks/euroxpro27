import { NextResponse } from "next/server";
import {
  checkPassword, clearFailures, clientIp, isAdminConfigured, isSameOrigin, isWeakAdminPassword, recordFailure, securityLog,
  startSession, takeAttempt,
} from "@/lib/admin/auth";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    securityLog("admin_bad_origin", request, { origin: request.headers.get("origin") ?? "" });
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "ADMIN_PASSWORD is not set on the server." }, { status: 503 });
  }
  const body = await request.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password.slice(0, 256) : "";
  const ip = clientIp(request);
  // The attempt is counted before the password is checked, so a burst of
  // parallel guesses cannot all pass the check before one is recorded.
  const attempt = await takeAttempt(ip);
  if (attempt.locked) {
    securityLog("admin_login_locked", request, { scope: attempt.scope });
    return NextResponse.json({ error: "Too many attempts. Try again in 15 minutes." }, { status: 429, headers: { "retry-after": "900" } });
  }
  if (!checkPassword(password)) {
    await recordFailure();
    securityLog("admin_login_failed", request);
    // Slow down password guessing.
    await new Promise((resolve) => setTimeout(resolve, 800));
    return NextResponse.json({ error: "Wrong password." }, { status: 401 });
  }
  await clearFailures(ip);
  await startSession();
  securityLog("admin_login", request, { weakPassword: isWeakAdminPassword() });
  return NextResponse.json({ ok: true });
}
