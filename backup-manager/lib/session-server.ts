import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, createSessionToken, verifySessionToken } from "./auth";

export function getDashboardPassword(): string | undefined {
  return process.env.BACKUP_DASHBOARD_PASSWORD;
}

export function getSessionSecret(): string | undefined {
  return process.env.DASHBOARD_SESSION_SECRET;
}

export async function isAuthenticated(): Promise<boolean> {
  const secret = getSessionSecret();
  if (!secret) return false;
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE_NAME)?.value, secret);
}

export async function setSessionCookie(): Promise<void> {
  const secret = getSessionSecret();
  if (!secret) throw new Error("Dashboard session secret is not configured");
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, createSessionToken(secret), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 8 * 60 * 60,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}
