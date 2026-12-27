import { NextResponse } from "next/server";
import { verifyPassword } from "@/lib/auth";
import { getDashboardPassword, getSessionSecret, setSessionCookie } from "@/lib/session-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const expectedPassword = getDashboardPassword();
  const secret = getSessionSecret();
  if (!expectedPassword || !secret) {
    return NextResponse.json({ error: "Backup dashboard is not configured" }, { status: 503 });
  }
  let candidate = "";
  try {
    const body = (await request.json()) as { password?: unknown };
    candidate = typeof body.password === "string" ? body.password : "";
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!verifyPassword(candidate, expectedPassword)) {
    return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  }
  await setSessionCookie();
  return NextResponse.json({ ok: true });
}
