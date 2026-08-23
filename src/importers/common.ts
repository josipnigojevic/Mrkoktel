import { createHash } from "node:crypto";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export type ImportIssueSeverity = "info" | "warning" | "error";
export type ImportReviewStatus = "source_supported_unreviewed" | "needs_review" | "approved" | "rejected";

export interface ImportIssueRecord {
  severity: ImportIssueSeverity;
  code: string;
  message: string;
  field?: string;
  rawValue?: string;
  details?: Record<string, unknown>;
}

export function normalizeWhitespace(value: string): string {
  return value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

export function normalizeName(value: string): string {
  return normalizeWhitespace(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .toLocaleLowerCase("en")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function slugify(value: string): string {
  return normalizeName(value).replace(/\s+/g, "-");
}

function sortedJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortedJsonValue);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, sortedJsonValue(item)]),
    );
  }
  return value;
}

export function stableJson(value: unknown): string {
  return JSON.stringify(sortedJsonValue(value));
}

export function sha256(value: string | Uint8Array): string {
  return createHash("sha256").update(value).digest("hex");
}

export interface FetchTextResult {
  requestedUrl: string;
  finalUrl: string;
  status: number;
  contentType: string;
  headers: Record<string, string>;
  text: string;
  sha256: string;
  retrievedAt: string;
  attempts: number;
  cachePath?: string;
}

export interface RespectfulFetcherOptions {
  allowedHosts: readonly string[];
  userAgent: string;
  minDelayMs?: number;
  maxRetries?: number;
  timeoutMs?: number;
  maxResponseBytes?: number;
  cacheDirectory?: string;
  fetchImpl?: typeof fetch;
}

export class RespectfulFetcher {
  readonly #allowedHosts: Set<string>;
  readonly #userAgent: string;
  readonly #minDelayMs: number;
  readonly #maxRetries: number;
  readonly #timeoutMs: number;
  readonly #maxResponseBytes: number;
  readonly #cacheDirectory?: string;
  readonly #fetch: typeof fetch;
  #lastRequestAt = 0;

  constructor(options: RespectfulFetcherOptions) {
    if (!options.userAgent.includes("/")) {
      throw new Error("A descriptive importer User-Agent is required");
    }
    this.#allowedHosts = new Set(options.allowedHosts.map((host) => host.toLocaleLowerCase("en")));
    this.#userAgent = options.userAgent;
    this.#minDelayMs = Math.max(250, options.minDelayMs ?? 1_250);
    this.#maxRetries = Math.min(5, Math.max(0, options.maxRetries ?? 3));
    this.#timeoutMs = Math.max(1_000, options.timeoutMs ?? 20_000);
    this.#maxResponseBytes = Math.max(1_024, options.maxResponseBytes ?? 5_000_000);
    this.#cacheDirectory = options.cacheDirectory;
    this.#fetch = options.fetchImpl ?? fetch;
  }

  assertAllowedUrl(input: string | URL): URL {
    const url = input instanceof URL ? new URL(input) : new URL(input);
    if (url.protocol !== "https:") throw new Error(`Only HTTPS imports are allowed: ${url.href}`);
    if (url.username || url.password) throw new Error("Credential-bearing URLs are not allowed");
    if (url.port && url.port !== "443") throw new Error(`Unexpected HTTPS port: ${url.port}`);
    if (!this.#allowedHosts.has(url.hostname.toLocaleLowerCase("en"))) {
      throw new Error(`Import hostname is not allowlisted: ${url.hostname}`);
    }
    url.hash = "";
    return url;
  }

  async fetchText(input: string | URL): Promise<FetchTextResult> {
    const url = this.assertAllowedUrl(input);
    let lastError: unknown;

    for (let attempt = 1; attempt <= this.#maxRetries + 1; attempt += 1) {
      const elapsed = Date.now() - this.#lastRequestAt;
      if (elapsed < this.#minDelayMs) await delay(this.#minDelayMs - elapsed);

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.#timeoutMs);
      try {
        this.#lastRequestAt = Date.now();
        const response = await this.#fetch(url, {
          redirect: "follow",
          signal: controller.signal,
          headers: {
            accept: "text/html,application/xhtml+xml;q=0.9,text/plain;q=0.8",
            "user-agent": this.#userAgent,
          },
        });
        const finalUrl = this.assertAllowedUrl(response.url || url.href);
        if ((response.status === 429 || response.status >= 500) && attempt <= this.#maxRetries) {
          await delay(retryDelay(response.headers.get("retry-after"), attempt));
          continue;
        }
        if (!response.ok) throw new Error(`HTTP ${response.status} for ${url.href}`);
        const contentLength = Number(response.headers.get("content-length") ?? "0");
        if (contentLength > this.#maxResponseBytes) throw new Error(`Response exceeds ${this.#maxResponseBytes} bytes`);
        const text = await response.text();
        if (Buffer.byteLength(text) > this.#maxResponseBytes) throw new Error(`Response exceeds ${this.#maxResponseBytes} bytes`);
        const digest = sha256(text);
        const headers = Object.fromEntries(response.headers.entries());
        const result: FetchTextResult = {
          requestedUrl: url.href,
          finalUrl: finalUrl.href,
          status: response.status,
          contentType: response.headers.get("content-type") ?? "application/octet-stream",
          headers,
          text,
          sha256: digest,
          retrievedAt: new Date().toISOString(),
          attempts: attempt,
        };
        if (this.#cacheDirectory) result.cachePath = await this.#cache(result);
        return result;
      } catch (error) {
        lastError = error;
        if (attempt > this.#maxRetries || !isRetryableError(error)) break;
        await delay(retryDelay(null, attempt));
      } finally {
        clearTimeout(timeout);
      }
    }
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }

  async #cache(result: FetchTextResult): Promise<string> {
    const directory = path.resolve(this.#cacheDirectory!);
    await mkdir(directory, { recursive: true });
    const destination = path.join(directory, `${result.sha256}.html`);
    const temporary = path.join(directory, `.${result.sha256}.${process.pid}.tmp`);
    await writeFile(temporary, result.text, { encoding: "utf8", flag: "wx" }).catch(async (error: unknown) => {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    });
    await rename(temporary, destination).catch(async (error: unknown) => {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    });
    return destination;
  }
}

function isRetryableError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.name === "AbortError" || /fetch|network|socket|timeout/i.test(error.message);
}

function retryDelay(retryAfter: string | null, attempt: number): number {
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.min(30_000, Math.max(250, seconds * 1_000));
  }
  return Math.min(15_000, 500 * 2 ** (attempt - 1));
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

