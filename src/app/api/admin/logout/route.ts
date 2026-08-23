import { NextResponse } from "next/server";
import { expiredSessionCookie } from "@/security/admin-auth";
import { hasValidOrigin } from "@/security/http";

export async function POST(request: Request) {
  if (!hasValidOrigin(request)) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(expiredSessionCookie());
  return response;
}
