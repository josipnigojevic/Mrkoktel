import { NextResponse } from "next/server";
import { z } from "zod";
import { createSessionValue, passwordMatches, sessionCookie } from "@/security/admin-auth";
import { hasValidOrigin, rateLimit } from "@/security/http";

const bodySchema = z.object({ password: z.string().min(1).max(256) }).strict();

export async function POST(request: Request) {
  if (!hasValidOrigin(request)) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const limited = rateLimit(request, "admin-login", 6, 5 * 60_000);
  if (!limited.allowed) return NextResponse.json({ error: "Too many attempts" }, { status: 429, headers: { "Retry-After": String(limited.retryAfter) } });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !passwordMatches(parsed.data.password)) return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookie(createSessionValue()));
  return response;
}
