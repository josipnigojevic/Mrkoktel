import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { migrate } from "drizzle-orm/postgres-js/migrator";

import { createDatabase } from "./client";

export async function runMigrations(options: { databaseUrl?: string; migrationsFolder?: string } = {}) {
  const connection = createDatabase(options.databaseUrl);
  const moduleDirectory = path.dirname(fileURLToPath(import.meta.url));
  const migrationsFolder = options.migrationsFolder ?? path.resolve(moduleDirectory, "../../drizzle");

  try {
    await migrate(connection.db, { migrationsFolder });
  } finally {
    await connection.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runMigrations()
    .then(() => process.stdout.write("Database migrations applied.\n"))
    .catch((error: unknown) => {
      process.stderr.write(`Migration failed: ${error instanceof Error ? error.message : String(error)}\n`);
      process.exitCode = 1;
    });
}
