import { NextResponse } from "next/server";
import { endSession, isSameOrigin, securityLog } from "@/lib/admin/auth";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    securityLog("admin_bad_origin", request, { origin: request.headers.get("origin") ?? "" });
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  await endSession();
  return NextResponse.json({ ok: true });
}
