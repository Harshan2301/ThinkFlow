import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE_NAME = "tf_backup_session";
const TOKEN_VERSION = "v1";

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function equalDigests(a: string, b: string): boolean {
  return timingSafeEqual(sha256(a), sha256(b));
}

export function verifyPassword(candidate: string | null | undefined, expected: string | undefined): boolean {
  if (!expected || candidate === null || candidate === undefined) return false;
  return equalDigests(candidate, expected);
}

function sign(secret: string, body: string): string {
  return createHmac("sha256", secret).update(body, "utf8").digest("base64url");
}

export function createSessionToken(secret: string, ttlSeconds = 8 * 60 * 60, nowSeconds = Math.floor(Date.now() / 1000)): string {
  if (!secret) throw new Error("Dashboard session secret is not configured");
  const payload = Buffer.from(JSON.stringify({ exp: nowSeconds + ttlSeconds }), "utf8").toString("base64url");
  const body = `${TOKEN_VERSION}.${payload}`;
  return `${body}.${sign(secret, body)}`;
}

export function verifySessionToken(
  token: string | null | undefined,
  secret: string | undefined,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (!token || !secret) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== TOKEN_VERSION) return false;
  const body = `${parts[0]}.${parts[1]}`;
  const expected = sign(secret, body);
  const providedBuf = Buffer.from(parts[2], "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { exp?: unknown };
    return typeof payload.exp === "number" && payload.exp > nowSeconds;
  } catch {
    return false;
  }
}
