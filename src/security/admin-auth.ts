import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "mrk_admin";
const SESSION_SECONDS = 60 * 60 * 8;

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) return null;
  return value;
}

function signature(payload: string, key: string) {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

export function passwordMatches(candidate: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || expected.length < 12 || candidate.length > 256) return false;
  const left = createHmac("sha256", "mr-koktel-admin-password").update(candidate).digest();
  const right = createHmac("sha256", "mr-koktel-admin-password").update(expected).digest();
  return timingSafeEqual(left, right);
}

export function createSessionValue() {
  const key = secret();
  if (!key) throw new Error("SESSION_SECRET must contain at least 32 characters");
  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS, nonce: randomBytes(12).toString("hex") })).toString("base64url");
  return `${payload}.${signature(payload, key)}`;
}

export function verifySessionValue(value: string | undefined) {
  const key = secret();
  if (!key || !value) return false;
  const [payload, supplied] = value.split(".");
  if (!payload || !supplied) return false;
  const expected = signature(payload, key);
  const left = Buffer.from(supplied);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: number };
    return typeof parsed.exp === "number" && parsed.exp > Date.now() / 1000;
  } catch { return false; }
}

export async function isAdminAuthenticated() {
  return verifySessionValue((await cookies()).get(COOKIE_NAME)?.value);
}

export function sessionCookie(value: string) {
  return { name: COOKIE_NAME, value, httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: "/", maxAge: SESSION_SECONDS };
}

export function expiredSessionCookie() {
  return { name: COOKIE_NAME, value: "", httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: "/", maxAge: 0 };
}
