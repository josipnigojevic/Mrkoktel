import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export function GET() { return NextResponse.json({ status: "alive", service: "mr-koktel", timestamp: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } }); }
