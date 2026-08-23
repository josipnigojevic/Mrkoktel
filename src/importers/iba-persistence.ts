import { and, eq } from "drizzle-orm";

import { AppDatabase } from "../db/client";
import {
  cocktailFormulations,
  cocktails,
  formulationComponents,
  formulationGarnishes,
  formulationSteps,
  ibaImportStaging,
  importIssues,
  importItems,
  importRuns,
  ingredientAliases,
  ingredients,
  sourceSnapshots,
  sources,
} from "../db/schema";
import { ImportIssueRecord, normalizeName } from "./common";
import { IBA_IMPORTER_VERSION, IbaCrawlReport } from "./iba";

export interface IbaFetchedSnapshot {
  locator: string;
  contentType: string;
  sha256: string;
  text: string;
  status: number;
  headers: Record<string, string>;
  retrievedAt?: string;
}

export interface IbaPersistenceReport {
  runId: string;
  sourceId: string;
  staged: number;
  formulationsCreated: number;
  formulationsUnchanged: number;
  issuesCreated: number;
  unresolvedIngredients: string[];
}

export async function persistIbaImport(
  db: AppDatabase,
  input: {
    report: IbaCrawlReport;
    snapshots: IbaFetchedSnapshot[];
    inputLocator?: string;
    importerVersion?: string;
  },
): Promise<IbaPersistenceReport> {
  return db.transaction(async (tx) => {
    const [source] = await tx
      .insert(sources)
      .values({
        kind: "website",
        name: "International Bartenders Association Official Cocktail List",
        canonicalUrl: "https://iba-world.com/cocktails/",
        publisher: "International Bartenders Association",
        licenseNote: "Recipe facts and source URLs imported; photography is not copied or licensed by this import.",
      })
      .onConflictDoUpdate({
        target: sources.canonicalUrl,
        set: { updatedAt: new Date() },
      })
      .returning({ id: sources.id });
    if (!source) throw new Error("Failed to resolve IBA source record");

    const [run] = await tx
      .insert(importRuns)
      .values({
        kind: "iba",
        status: "running",
        sourceId: source.id,
        importerVersion: input.importerVersion ?? IBA_IMPORTER_VERSION,
        inputLocator: input.inputLocator ?? "https://iba-world.com/cocktails/all-cocktails/",
        options: { expectedCount: 102 },
      })
      .returning({ id: importRuns.id });
    if (!run) throw new Error("Failed to create IBA import run");

    const snapshotIds = new Map<string, string>();
    for (const snapshot of input.snapshots) {
      const existing = await tx
        .select({ id: sourceSnapshots.id })
        .from(sourceSnapshots)
        .where(and(eq(sourceSnapshots.locator, snapshot.locator), eq(sourceSnapshots.contentSha256, snapshot.sha256)))
        .limit(1);
      let snapshotId = existing[0]?.id;
      if (!snapshotId) {
        const [created] = await tx
          .insert(sourceSnapshots)
          .values({
            sourceId: source.id,
            locator: snapshot.locator,
            contentType: snapshot.contentType,
            contentSha256: snapshot.sha256,
            rawContent: snapshot.text,
            byteLength: Buffer.byteLength(snapshot.text),
            httpStatus: snapshot.status,
            responseHeaders: snapshot.headers,
            retrievedAt: snapshot.retrievedAt ? new Date(snapshot.retrievedAt) : new Date(),
          })
          .returning({ id: sourceSnapshots.id });
        snapshotId = created?.id;
      }
      if (snapshotId) snapshotIds.set(`${snapshot.locator}\0${snapshot.sha256}`, snapshotId);
    }

    const unresolvedIngredients = new Set<string>();
    let formulationsCreated = 0;
    let formulationsUnchanged = 0;
    let issuesCreated = 0;

    for (const detail of input.report.cocktails) {
      const snapshot = input.snapshots.find(
        (candidate) => candidate.sha256 === detail.sourceHtmlSha256 && [detail.sourceUrl, detail.canonicalUrl].includes(candidate.locator),
      );
      const snapshotId = snapshot ? snapshotIds.get(`${snapshot.locator}\0${snapshot.sha256}`) : undefined;
      const parsedPayload = detail as unknown as Record<string, unknown>;
      const allIssues: ImportIssueRecord[] = [...detail.issues];

      const [item] = await tx
        .insert(importItems)
        .values({
          runId: run.id,
          externalKey: detail.canonicalUrl,
          sourceLocator: detail.canonicalUrl,
          status: "staged",
          sourceFingerprint: detail.sourceHtmlSha256,
          normalizedFingerprint: detail.formulationFingerprint,
          snapshotId,
          rawPayload: { sourceUrl: detail.sourceUrl, sourceHtmlSha256: detail.sourceHtmlSha256 },
          normalizedPayload: parsedPayload,
        })
        .onConflictDoUpdate({
          target: [importItems.runId, importItems.externalKey],
          set: {
            status: "staged",
            sourceFingerprint: detail.sourceHtmlSha256,
            normalizedFingerprint: detail.formulationFingerprint,
            snapshotId,
            normalizedPayload: parsedPayload,
            updatedAt: new Date(),
          },
        })
        .returning({ id: importItems.id });
      if (!item) throw new Error(`Failed to stage ${detail.canonicalUrl}`);

      await tx
        .insert(ibaImportStaging)
        .values({
          runId: run.id,
          sourceUrl: detail.sourceUrl,
          canonicalUrl: detail.canonicalUrl,
          name: detail.name,
          normalizedName: detail.normalizedName,
          category: detail.category,
          sourceFingerprint: detail.sourceHtmlSha256,
          formulationFingerprint: detail.formulationFingerprint,
          parsedPayload,
          issueCount: detail.issues.length,
          status: detail.reviewStatus,
        })
        .onConflictDoUpdate({
          target: [ibaImportStaging.runId, ibaImportStaging.canonicalUrl],
          set: {
            sourceFingerprint: detail.sourceHtmlSha256,
            formulationFingerprint: detail.formulationFingerprint,
            parsedPayload,
            issueCount: detail.issues.length,
            status: detail.reviewStatus,
            updatedAt: new Date(),
          },
        });

      const [cocktail] = await tx
        .insert(cocktails)
        .values({ slug: detail.slug, name: detail.name, normalizedName: detail.normalizedName })
        .onConflictDoUpdate({ target: cocktails.normalizedName, set: { name: detail.name, updatedAt: new Date() } })
        .returning({ id: cocktails.id });
      if (!cocktail) throw new Error(`Failed to resolve cocktail ${detail.name}`);

      const [createdFormulation] = await tx
        .insert(cocktailFormulations)
        .values({
          cocktailId: cocktail.id,
          sourceId: source.id,
          sourceLocator: detail.canonicalUrl,
          sourceCategory: detail.category,
          versionLabel: `IBA ${new Date().toISOString().slice(0, 10)}`,
          fingerprint: detail.formulationFingerprint,
          status: detail.reviewStatus === "approved" ? "published" : "review",
          methodRaw: detail.methodRaw,
          garnishRaw: detail.garnishRaw,
          imageSourceUrl: detail.imageUrl,
          videoUrl: detail.videoUrl,
          confidence: detail.reviewStatus === "approved" ? "high" : "medium",
          reviewStatus: detail.reviewStatus,
        })
        .onConflictDoNothing()
        .returning({ id: cocktailFormulations.id });

      let formulationId = createdFormulation?.id;
      if (!formulationId) {
        const existing = await tx
          .select({ id: cocktailFormulations.id })
          .from(cocktailFormulations)
          .where(
            and(
              eq(cocktailFormulations.sourceId, source.id),
              eq(cocktailFormulations.sourceLocator, detail.canonicalUrl),
              eq(cocktailFormulations.fingerprint, detail.formulationFingerprint),
            ),
          )
          .limit(1);
        formulationId = existing[0]?.id;
        formulationsUnchanged += 1;
      } else {
        formulationsCreated += 1;
        for (const component of detail.ingredients) {
          const ingredientId = await resolveIngredientId(tx, component.ingredientNormalized);
          if (!ingredientId) {
            unresolvedIngredients.add(component.ingredientRaw);
            allIssues.push({
              severity: "warning",
              code: "unresolved_ingredient",
              field: `ingredients.${component.ordinal}`,
              message: "Ingredient has no approved database mapping",
              rawValue: component.ingredientRaw,
            });
          }
          await tx.insert(formulationComponents).values({
            formulationId,
            ordinal: component.ordinal,
            ingredientId,
            ingredientRaw: component.ingredientRaw,
            ingredientNormalized: component.ingredientNormalized,
            quantityKind: component.quantityKind,
            quantityMin: component.quantityMin?.toString(),
            quantityMax: component.quantityMax?.toString(),
            unitRaw: component.unitRaw,
            unitNormalized: component.unitNormalized,
            amountMl: component.amountMl?.toString(),
            optional: component.optional,
            preparationNote: component.preparationNote,
            sourceLineRaw: component.sourceLineRaw,
            reviewStatus: ingredientId ? component.reviewStatus : "needs_review",
          });
        }
        for (const [index, paragraph] of detail.methodParagraphs.entries()) {
          await tx.insert(formulationSteps).values({ formulationId, ordinal: index + 1, instruction: paragraph });
        }
        if (detail.garnishRaw && normalizeName(detail.garnishRaw) !== "n a") {
          await tx.insert(formulationGarnishes).values({ formulationId, ordinal: 1, garnishRaw: detail.garnishRaw });
        }
      }

      if (!formulationId) throw new Error(`Failed to resolve formulation ${detail.name}`);
      await tx
        .update(ibaImportStaging)
        .set({ persistedFormulationId: formulationId, updatedAt: new Date() })
        .where(and(eq(ibaImportStaging.runId, run.id), eq(ibaImportStaging.canonicalUrl, detail.canonicalUrl)));
      await tx
        .update(importItems)
        .set({ status: "persisted", persistedEntityType: "cocktail_formulation", persistedEntityId: formulationId, updatedAt: new Date() })
        .where(eq(importItems.id, item.id));

      if (allIssues.length) {
        await tx.insert(importIssues).values(
          allIssues.map((issue) => ({
            runId: run.id,
            itemId: item.id,
            severity: issue.severity,
            code: issue.code,
            field: issue.field,
            message: issue.message,
            rawValue: issue.rawValue,
            details: issue.details ?? {},
            status: issueStatus(issue),
          })),
        );
        issuesCreated += allIssues.length;
      }
    }

    if (input.report.issues.length) {
      await tx.insert(importIssues).values(
        input.report.issues.map((issue) => ({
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
      issuesCreated += input.report.issues.length;
    }

    const result: IbaPersistenceReport = {
      runId: run.id,
      sourceId: source.id,
      staged: input.report.cocktails.length,
      formulationsCreated,
      formulationsUnchanged,
      issuesCreated,
      unresolvedIngredients: [...unresolvedIngredients].sort((a, b) => a.localeCompare(b)),
    };
    const hasErrors = [...input.report.issues, ...input.report.cocktails.flatMap((detail) => detail.issues)].some(
      (issue) => issue.severity === "error",
    );
    await tx
      .update(importRuns)
      .set({ status: hasErrors ? "partial" : "succeeded", report: { ...result }, finishedAt: new Date() })
      .where(eq(importRuns.id, run.id));
    return result;
  });
}

async function resolveIngredientId(db: Pick<AppDatabase, "select">, normalized: string): Promise<string | undefined> {
  const exact = await db.select({ id: ingredients.id }).from(ingredients).where(eq(ingredients.normalizedName, normalized)).limit(1);
  if (exact[0]) return exact[0].id;
  const alias = await db
    .select({ id: ingredientAliases.ingredientId })
    .from(ingredientAliases)
    .where(eq(ingredientAliases.normalizedAlias, normalized))
    .limit(1);
  return alias[0]?.id;
}

function issueStatus(issue: ImportIssueRecord): "source_supported_unreviewed" | "needs_review" {
  return issue.severity === "info" ? "source_supported_unreviewed" : "needs_review";
}
