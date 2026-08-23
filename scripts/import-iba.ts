import path from "node:path";
import { pathToFileURL } from "node:url";

import { createDatabase } from "../src/db/client";
import { RespectfulFetcher } from "../src/importers/common";
import {
  assertIbaRobotsAllowsImport,
  crawlIbaLibrary,
  IBA_ALLOWED_HOSTS,
  IBA_IMPORTER_VERSION,
  IBA_INDEX_URL,
} from "../src/importers/iba";
import { IbaFetchedSnapshot, persistIbaImport } from "../src/importers/iba-persistence";

const DEFAULT_IBA_USER_AGENT = `MrKoktel-IBA-Importer/${IBA_IMPORTER_VERSION} (recipe provenance import; rate-limited)`;
const DEFAULT_IBA_REQUEST_DELAY_MS = 1_250;

export interface CliOptions {
  persist: boolean;
  startUrl: string;
  maxPages: number;
  expectedCount: number;
  delayMs: number;
  userAgent: string;
  cacheDirectory?: string;
  databaseUrl?: string;
}

export interface IbaImportEnvironment {
  IBA_REQUEST_DELAY_MS?: string;
  IBA_USER_AGENT?: string;
}

export async function runIbaImportCli(argv = process.argv.slice(2)): Promise<Record<string, unknown>> {
  const options = parseIbaImportCliOptions(argv);
  const fetcher = new RespectfulFetcher({
    allowedHosts: IBA_ALLOWED_HOSTS,
    userAgent: options.userAgent,
    minDelayMs: options.delayMs,
    maxRetries: 3,
    timeoutMs: 20_000,
    cacheDirectory: options.cacheDirectory,
  });
  const robots = await fetcher.fetchText("https://iba-world.com/robots.txt");
  assertIbaRobotsAllowsImport(robots.text);
  const snapshots = new Map<string, IbaFetchedSnapshot>();
  snapshots.set(`${robots.finalUrl}\0${robots.sha256}`, {
    locator: robots.finalUrl,
    contentType: robots.contentType,
    sha256: robots.sha256,
    text: robots.text,
    status: robots.status,
    headers: robots.headers,
    retrievedAt: robots.retrievedAt,
  });

  const report = await crawlIbaLibrary({
    fetcher,
    startUrl: options.startUrl,
    maxPages: options.maxPages,
    expectedCount: options.expectedCount,
    onFetch: (result) => {
      snapshots.set(`${result.finalUrl}\0${result.sha256}`, {
        locator: result.finalUrl,
        contentType: result.contentType,
        sha256: result.sha256,
        text: result.text,
        status: result.status,
        headers: result.headers,
      });
    },
  });

  const issueCounts = report.issues
    .concat(report.cocktails.flatMap((cocktail) => cocktail.issues))
    .reduce<Record<string, number>>((counts, issue) => {
      counts[issue.code] = (counts[issue.code] ?? 0) + 1;
      return counts;
    }, {});
  const summary: Record<string, unknown> = {
    mode: options.persist ? "persist" : "dry-run",
    importerVersion: IBA_IMPORTER_VERSION,
    indexPages: report.indexPages,
    discovered: report.discovered,
    parsed: report.parsed,
    categoryCounts: report.categoryCounts,
    reviewRequired: report.cocktails.filter((cocktail) => cocktail.reviewStatus === "needs_review").length,
    issues: issueCounts,
    snapshots: snapshots.size,
  };

  if (options.persist) {
    const connection = createDatabase(options.databaseUrl);
    try {
      summary.persistence = await persistIbaImport(connection.db, {
        report,
        snapshots: [...snapshots.values()],
        inputLocator: options.startUrl,
      });
    } finally {
      await connection.close();
    }
  }
  return summary;
}

export function parseIbaImportCliOptions(
  argv: string[],
  environment: IbaImportEnvironment = {
    IBA_REQUEST_DELAY_MS: process.env.IBA_REQUEST_DELAY_MS,
    IBA_USER_AGENT: process.env.IBA_USER_AGENT,
  },
): CliOptions {
  const options: CliOptions = {
    persist: false,
    startUrl: IBA_INDEX_URL,
    maxPages: 20,
    expectedCount: 102,
    delayMs: DEFAULT_IBA_REQUEST_DELAY_MS,
    userAgent: DEFAULT_IBA_USER_AGENT,
  };
  let cliDelay: string | undefined;
  let cliUserAgent: string | undefined;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]!;
    const next = () => {
      const value = argv[++index];
      if (!value) throw new Error(`${argument} requires a value`);
      return value;
    };
    if (argument === "--persist") options.persist = true;
    else if (argument === "--dry-run") options.persist = false;
    else if (argument === "--start-url") options.startUrl = next();
    else if (argument === "--max-pages") options.maxPages = boundedInteger(next(), 1, 50, argument);
    else if (argument === "--expected-count") options.expectedCount = boundedInteger(next(), 1, 1_000, argument);
    else if (argument === "--delay-ms") cliDelay = next();
    else if (argument === "--user-agent") cliUserAgent = next();
    else if (argument === "--cache-dir") options.cacheDirectory = path.resolve(next());
    else if (argument === "--database-url") options.databaseUrl = next();
    else if (argument === "--help") throw new Error(usage());
    else throw new Error(`Unknown option: ${argument}\n${usage()}`);
  }
  const delaySource = cliDelay ?? environment.IBA_REQUEST_DELAY_MS;
  if (delaySource !== undefined) {
    options.delayMs = boundedInteger(delaySource, 250, 60_000, cliDelay === undefined ? "IBA_REQUEST_DELAY_MS" : "--delay-ms");
  }
  const userAgentSource = cliUserAgent ?? environment.IBA_USER_AGENT;
  if (userAgentSource !== undefined) {
    options.userAgent = validatedUserAgent(userAgentSource, cliUserAgent === undefined ? "IBA_USER_AGENT" : "--user-agent");
  }
  const start = new URL(options.startUrl);
  if (start.protocol !== "https:" || !IBA_ALLOWED_HOSTS.includes(start.hostname as (typeof IBA_ALLOWED_HOSTS)[number])) {
    throw new Error("--start-url must be an HTTPS URL on iba-world.com");
  }
  return options;
}

function validatedUserAgent(value: string, option: string): string {
  const normalized = value.trim();
  if (normalized.length < 3 || normalized.length > 256 || !normalized.includes("/") || !/^[\x20-\x7e]+$/.test(normalized)) {
    throw new Error(`${option} must be 3 to 256 printable ASCII characters and include a product/version token`);
  }
  return normalized;
}

function boundedInteger(value: string, min: number, max: number, option: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) throw new Error(`${option} must be an integer from ${min} to ${max}`);
  return parsed;
}

function usage(): string {
  return [
    "Usage: import-iba [--dry-run|--persist] [--delay-ms 1250] [--user-agent PRODUCT/VERSION] [--max-pages 20] [--expected-count 102] [--cache-dir PATH]",
    "Environment defaults: IBA_REQUEST_DELAY_MS, IBA_USER_AGENT. Explicit CLI options take precedence.",
  ].join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runIbaImportCli()
    .then((report) => process.stdout.write(`${JSON.stringify(report, null, 2)}\n`))
    .catch((error: unknown) => {
      process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
      process.exitCode = 1;
    });
}
