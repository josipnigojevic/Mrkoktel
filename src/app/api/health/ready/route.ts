import { NextResponse } from "next/server";
import postgres from "postgres";

export const dynamic = "force-dynamic";

let healthClient: ReturnType<typeof postgres> | null = null;
let healthClientUrl = "";

function databaseClient(url: string) {
  if (healthClient === null || healthClientUrl !== url) {
    healthClient = postgres(url, {
      max: 1,
      connect_timeout: 3,
      idle_timeout: 20,
      prepare: false,
    });
    healthClientUrl = url;
  }
  return healthClient;
}

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  const url = process.env.DATABASE_URL;
  if (!url) {
    if (process.env.REQUIRE_DATABASE === "true") {
      return NextResponse.json(
        { status: "not-ready", database: "configuration-missing" },
        { status: 503, headers },
      );
    }
    return NextResponse.json({ status: "ready", database: "embedded-catalog-mode" }, { headers });
  }
  try {
    await databaseClient(url)`select 1 as ready`;
    return NextResponse.json({ status: "ready", database: "reachable" }, { headers });
  } catch {
    return NextResponse.json(
      { status: "not-ready", database: "unavailable" },
      { status: 503, headers },
    );
  }
}
