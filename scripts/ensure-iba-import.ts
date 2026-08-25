import path from "node:path";
import { pathToFileURL } from "node:url";

import { count } from "drizzle-orm";

import { createDatabase } from "../src/db/client";
import { cocktailFormulations, cocktails, ibaImportStaging } from "../src/db/schema";
import { IBA_INDEX_URL } from "../src/importers/iba";
import { runIbaImportCli } from "./import-iba";

const EXPECTED_IBA_COUNT = 102;
const DEFAULT_CACHE_DIR = "data/imports/cache/iba-live";

export async function ensureIbaImport() {
  const connection = createDatabase();
  try {
    const [cocktailCount, formulationCount, stagedCount] = await Promise.all([
      connection.db.select({ value: count() }).from(cocktails),
      connection.db.select({ value: count() }).from(cocktailFormulations),
      connection.db.select({ value: count() }).from(ibaImportStaging),
    ]);
    const current = {
      cocktails: cocktailCount[0]?.value ?? 0,
      formulations: formulationCount[0]?.value ?? 0,
      ibaStaged: stagedCount[0]?.value ?? 0,
    };
    if (current.cocktails >= EXPECTED_IBA_COUNT && current.ibaStaged >= EXPECTED_IBA_COUNT) {
      return { mode: "skip", expectedIbaCount: EXPECTED_IBA_COUNT, current };
    }
  } finally {
    await connection.close();
  }

  const cacheDirectory = path.resolve(process.env.IBA_CACHE_DIR ?? DEFAULT_CACHE_DIR);
  return runIbaImportCli([
    "--persist",
    "--start-url",
    IBA_INDEX_URL,
    "--expected-count",
    String(EXPECTED_IBA_COUNT),
    "--cache-dir",
    cacheDirectory,
  ]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  ensureIbaImport()
    .then((report) => process.stdout.write(`${JSON.stringify(report, null, 2)}\n`))
    .catch((error: unknown) => {
      process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
      process.exitCode = 1;
    });
}
