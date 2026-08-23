import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

export type AppDatabase = ReturnType<typeof createDatabase>["db"];

export function databaseUrl(explicit?: string): string {
  const value = explicit ?? process.env.DATABASE_URL;
  if (!value) {
    throw new Error("DATABASE_URL is required for database operations");
  }
  return value;
}

export function createDatabase(url = databaseUrl()) {
  const client = postgres(url, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 15,
    prepare: false,
  });
  return {
    client,
    db: drizzle(client, { schema }),
    close: async () => client.end({ timeout: 5 }),
  };
}

