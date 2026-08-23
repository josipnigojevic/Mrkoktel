import { and, eq } from "drizzle-orm";

import { AppDatabase } from "../db/client";
import {
  flavorFamilies,
  flavorHeadings,
  flavorPairCandidates,
  flavorPairOccurrences,
  importIssues,
  importItems,
  importRuns,
  sourceSnapshots,
  sources,
} from "../db/schema";
import { ImportIssueRecord } from "./common";
import { FlavorPdfParseResult } from "./flavor-pdf";

export interface FlavorPersistenceReport {
  runId: string;
  sourceId: string;
  families: number;
  headings: number;
  candidates: number;
  occurrences: number;
  issues: number;
}

/**
 * PostgreSQL compares UUID values by their underlying bytes. Canonical UUID
 * strings are fixed-width lowercase hexadecimal, so a direct ECMAScript string
 * comparison produces the same order without depending on the host locale.
 */
export function orderUuidEndpointIds(left: string, right: string): [string, string] {
  return left <= right ? [left, right] : [right, left];
}

export async function persistFlavorPdfImport(
  db: AppDatabase,
  input: {
    parsed: FlavorPdfParseResult;
    pdfSha256: string;
    pdfByteLength: number;
    sourceLocator: string;
    edition?: string;
    importerVersion?: string;
  },
): Promise<FlavorPersistenceReport> {
  return db.transaction(async (tx) => {
    const canonicalUrl = `urn:sha256:${input.pdfSha256}`;
    const [source] = await tx
      .insert(sources)
      .values({
        kind: "pdf",
        name: "The Flavor Thesaurus",
        canonicalUrl,
        publisher: "Bloomsbury",
        edition: input.edition,
        licenseNote: "Only taxonomy names, unordered pair presence, and locators are retained; source prose and recipes are excluded.",
        metadata: { sha256: input.pdfSha256 },
      })
      .onConflictDoUpdate({ target: sources.canonicalUrl, set: { updatedAt: new Date() } })
      .returning({ id: sources.id });
    if (!source) throw new Error("Failed to resolve Flavor Thesaurus source");

    const [run] = await tx
      .insert(importRuns)
      .values({
        kind: "flavor_pdf",
        status: "running",
        sourceId: source.id,
        importerVersion: input.importerVersion ?? "flavor-pdf-v1",
        inputLocator: input.sourceLocator,
        options: { expectedFamilies: 16, expectedHeadings: 99, expectedPairs: 1089 },
      })
      .returning({ id: importRuns.id });
    if (!run) throw new Error("Failed to create flavor PDF import run");

    const existingSnapshot = await tx
      .select({ id: sourceSnapshots.id })
      .from(sourceSnapshots)
      .where(and(eq(sourceSnapshots.locator, input.sourceLocator), eq(sourceSnapshots.contentSha256, input.pdfSha256)))
      .limit(1);
    let snapshotId = existingSnapshot[0]?.id;
    if (!snapshotId) {
      const [snapshot] = await tx
        .insert(sourceSnapshots)
        .values({
          sourceId: source.id,
          locator: input.sourceLocator,
          contentType: "application/pdf",
          contentSha256: input.pdfSha256,
          rawContent: null,
          byteLength: input.pdfByteLength,
          responseHeaders: {},
        })
        .returning({ id: sourceSnapshots.id });
      snapshotId = snapshot?.id;
    }

    const familyIds = new Map<string, string>();
    for (const [index, family] of input.parsed.families.entries()) {
      const [row] = await tx
        .insert(flavorFamilies)
        .values({ sourceId: source.id, slug: family.slug, name: family.name, ordinal: index + 1 })
        .onConflictDoUpdate({
          target: [flavorFamilies.sourceId, flavorFamilies.slug],
          set: { name: family.name, ordinal: index + 1, updatedAt: new Date() },
        })
        .returning({ id: flavorFamilies.id });
      if (!row) throw new Error(`Failed to resolve flavor family ${family.name}`);
      familyIds.set(family.slug, row.id);
    }

    const headingIds = new Map<string, string>();
    for (const heading of input.parsed.headings) {
      const familyId = familyIds.get(heading.familySlug);
      if (!familyId) throw new Error(`Missing family ${heading.familySlug}`);
      const [row] = await tx
        .insert(flavorHeadings)
        .values({
          familyId,
          slug: heading.slug,
          name: heading.name,
          normalizedName: heading.normalizedName,
          ordinal: heading.ordinal,
          isComposite: heading.isComposite,
        })
        .onConflictDoUpdate({
          target: flavorHeadings.normalizedName,
          set: { familyId, slug: heading.slug, name: heading.name, ordinal: heading.ordinal, isComposite: heading.isComposite, updatedAt: new Date() },
        })
        .returning({ id: flavorHeadings.id });
      if (!row) throw new Error(`Failed to resolve flavor heading ${heading.name}`);
      headingIds.set(heading.normalizedName, row.id);
    }

    let occurrenceCount = 0;
    for (const candidate of input.parsed.candidates) {
      const endpointIds = [headingIds.get(candidate.normalizedA), headingIds.get(candidate.normalizedB)];
      if (!endpointIds[0] || !endpointIds[1]) throw new Error(`Missing heading mapping for ${candidate.headingA} / ${candidate.headingB}`);
      const [headingAId, headingBId] = orderUuidEndpointIds(endpointIds[0], endpointIds[1]);
      const [row] = await tx
        .insert(flavorPairCandidates)
        .values({
          sourceId: source.id,
          headingAId,
          headingBId,
          substantiveOccurrences: candidate.substantiveOccurrences,
          crossReferenceOccurrences: candidate.crossReferenceOccurrences,
          subjective: true,
          status: "source_supported_unreviewed",
          sourceFingerprint: candidate.sourceFingerprint,
        })
        .onConflictDoUpdate({
          target: [flavorPairCandidates.sourceId, flavorPairCandidates.headingAId, flavorPairCandidates.headingBId],
          set: {
            substantiveOccurrences: candidate.substantiveOccurrences,
            crossReferenceOccurrences: candidate.crossReferenceOccurrences,
            sourceFingerprint: candidate.sourceFingerprint,
            updatedAt: new Date(),
          },
        })
        .returning({ id: flavorPairCandidates.id });
      if (!row) throw new Error(`Failed to persist flavor pair ${candidate.headingA} / ${candidate.headingB}`);

      await tx
        .insert(importItems)
        .values({
          runId: run.id,
          externalKey: `${candidate.normalizedA}::${candidate.normalizedB}`,
          sourceLocator: candidate.occurrences.map((occurrence) => `physical-page:${occurrence.physicalPage}`).join(","),
          status: "persisted",
          sourceFingerprint: candidate.sourceFingerprint,
          normalizedFingerprint: candidate.sourceFingerprint,
          snapshotId,
          rawPayload: {
            headings: [candidate.headingA, candidate.headingB],
            locators: candidate.occurrences.map(({ physicalPage, printedPage, isCrossReference }) => ({
              physicalPage,
              printedPage,
              isCrossReference,
            })),
          },
          normalizedPayload: {
            pair: [candidate.normalizedA, candidate.normalizedB],
            status: candidate.status,
            subjective: true,
          },
          persistedEntityType: "flavor_pair_candidate",
          persistedEntityId: row.id,
        })
        .onConflictDoUpdate({
          target: [importItems.runId, importItems.externalKey],
          set: { status: "persisted", persistedEntityId: row.id, updatedAt: new Date() },
        });

      for (const occurrence of candidate.occurrences) {
        await tx
          .insert(flavorPairOccurrences)
          .values({
            candidateId: row.id,
            snapshotId,
            physicalPage: occurrence.physicalPage,
            printedPage: occurrence.printedPage,
            headingRaw: occurrence.headingRaw,
            isCrossReference: occurrence.isCrossReference,
            locatorFingerprint: occurrence.locatorFingerprint,
          })
          .onConflictDoNothing();
        occurrenceCount += 1;
      }
    }

    if (input.parsed.issues.length) {
      await tx.insert(importIssues).values(
        input.parsed.issues.map((issue) => ({
          runId: run.id,
          severity: issue.severity,
          code: issue.code,
          field: issue.field,
          message: issue.message,
          rawValue: issue.rawValue,
          details: issue.details ?? {},
          status: issueStatus(issue),
        })),
      );
    }

    const report: FlavorPersistenceReport = {
      runId: run.id,
      sourceId: source.id,
      families: input.parsed.families.length,
      headings: input.parsed.headings.length,
      candidates: input.parsed.candidates.length,
      occurrences: occurrenceCount,
      issues: input.parsed.issues.length,
    };
    await tx
      .update(importRuns)
      .set({
        status: input.parsed.issues.some((issue) => issue.severity === "error") ? "partial" : "succeeded",
        report: { ...report },
        finishedAt: new Date(),
      })
      .where(eq(importRuns.id, run.id));
    return report;
  });
}

function issueStatus(issue: ImportIssueRecord): "source_supported_unreviewed" | "needs_review" {
  return issue.severity === "info" ? "source_supported_unreviewed" : "needs_review";
}
