import { readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { createDatabase } from "../src/db/client";
import { sha256 } from "../src/importers/common";
import { extractFlavorPdfText, parseFlavorThesaurusText } from "../src/importers/flavor-pdf";
import { persistFlavorPdfImport } from "../src/importers/flavor-persistence";

interface CliOptions {
  pdfPath: string;
  persist: boolean;
  databaseUrl?: string;
  candidateOutput?: string;
  pdftotextCommand?: string;
}

export async function runFlavorPdfImportCli(argv = process.argv.slice(2)): Promise<Record<string, unknown>> {
  const options = parseArgs(argv);
  const pdfStat = await stat(options.pdfPath);
  if (!pdfStat.isFile()) throw new Error(`Not a regular file: ${options.pdfPath}`);
  if (pdfStat.size > 250 * 1024 * 1024) throw new Error("PDF exceeds the 250 MB import limit");
  const pdfBytes = await readFile(options.pdfPath);
  if (!pdfBytes.subarray(0, 5).equals(Buffer.from("%PDF-"))) throw new Error("Input does not have a PDF signature");
  const pdfSha256 = sha256(pdfBytes);
  const extractedText = await extractFlavorPdfText(options.pdfPath, { pdftotextCommand: options.pdftotextCommand });
  const parsed = parseFlavorThesaurusText(extractedText);

  if (options.candidateOutput) {
    const artifact = {
      source: { sha256: pdfSha256, filename: path.basename(options.pdfPath) },
      stats: parsed.stats,
      families: parsed.families,
      candidates: parsed.candidates,
      issues: parsed.issues,
    };
    await writeFile(options.candidateOutput, `${JSON.stringify(artifact, null, 2)}\n`, { encoding: "utf8", flag: "w" });
  }

  const summary: Record<string, unknown> = {
    mode: options.persist ? "persist" : "dry-run",
    sourceSha256: pdfSha256,
    ...parsed.stats,
    reviewStatus: "source_supported_unreviewed",
    issueCounts: parsed.issues.reduce<Record<string, number>>((counts, issue) => {
      counts[issue.code] = (counts[issue.code] ?? 0) + 1;
      return counts;
    }, {}),
    candidateOutput: options.candidateOutput,
  };

  if (options.persist) {
    const connection = createDatabase(options.databaseUrl);
    try {
      summary.persistence = await persistFlavorPdfImport(connection.db, {
        parsed,
        pdfSha256,
        pdfByteLength: pdfStat.size,
        sourceLocator: path.resolve(options.pdfPath),
      });
    } finally {
      await connection.close();
    }
  }
  return summary;
}

function parseArgs(argv: string[]): CliOptions {
  let pdfPath: string | undefined;
  const options: Omit<CliOptions, "pdfPath"> = { persist: false };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]!;
    const next = () => {
      const value = argv[++index];
      if (!value) throw new Error(`${argument} requires a value`);
      return value;
    };
    if (argument === "--persist") options.persist = true;
    else if (argument === "--dry-run") options.persist = false;
    else if (argument === "--database-url") options.databaseUrl = next();
    else if (argument === "--candidate-output") options.candidateOutput = path.resolve(next());
    else if (argument === "--pdftotext") options.pdftotextCommand = next();
    else if (argument === "--help") throw new Error(usage());
    else if (argument.startsWith("--")) throw new Error(`Unknown option: ${argument}\n${usage()}`);
    else if (pdfPath) throw new Error(`Unexpected second input path: ${argument}`);
    else pdfPath = path.resolve(argument);
  }
  if (!pdfPath) throw new Error(usage());
  if (path.extname(pdfPath).toLocaleLowerCase("en") !== ".pdf") throw new Error("Input path must end in .pdf");
  return { pdfPath, ...options };
}

function usage(): string {
  return "Usage: import-flavor-pdf PDF_PATH [--dry-run|--persist] [--candidate-output PATH] [--pdftotext COMMAND]";
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runFlavorPdfImportCli()
    .then((report) => process.stdout.write(`${JSON.stringify(report, null, 2)}\n`))
    .catch((error: unknown) => {
      process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
      process.exitCode = 1;
    });
}

