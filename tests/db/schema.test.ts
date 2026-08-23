import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

import { getTableName } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  barInventories,
  bartenderFeedback,
  cocktailFamilies,
  cocktailFormulations,
  cocktails,
  collections,
  favorites,
  flavorPairCandidates,
  flavorPairOccurrences,
  generatedComponents,
  generationRecords,
  garnishes,
  importIssues,
  importItems,
  importRuns,
  ingredients,
  personalNotes,
  sourceSnapshots,
  substitutions,
} from "../../src/db/schema";

describe("normalized database schema", () => {
  it("keeps concepts, formulations, components, snapshots, and review issues separate", () => {
    expect([
      cocktails,
      cocktailFormulations,
      ingredients,
      sourceSnapshots,
      importRuns,
      importItems,
      importIssues,
      flavorPairCandidates,
      flavorPairOccurrences,
      cocktailFamilies,
      garnishes,
      substitutions,
      generationRecords,
      generatedComponents,
      bartenderFeedback,
      barInventories,
      favorites,
      collections,
      personalNotes,
    ].map(getTableName)).toEqual([
      "cocktails",
      "cocktail_formulations",
      "ingredients",
      "source_snapshots",
      "import_runs",
      "import_items",
      "import_issues",
      "flavor_pair_candidates",
      "flavor_pair_occurrences",
      "cocktail_families",
      "garnishes",
      "substitutions",
      "generation_records",
      "generated_components",
      "bartender_feedback",
      "bar_inventories",
      "favorites",
      "collections",
      "personal_notes",
    ]);
  });

  it("checks in an initial migration with extensions, constraints, and ingestion tables", async () => {
    const directory = path.resolve("drizzle");
    const migrationFile = (await readdir(directory)).find((entry) => /^0000_.+\.sql$/.test(entry));
    expect(migrationFile).toBeDefined();
    const migration = await readFile(path.join(directory, migrationFile!), "utf8");
    expect(migration).toContain('CREATE EXTENSION IF NOT EXISTS "pg_trgm"');
    expect(migration).toContain('CREATE TABLE "iba_import_staging"');
    expect(migration).toContain('CREATE TABLE "flavor_pair_occurrences"');
    expect(migration).toContain('CREATE TABLE "cocktail_families"');
    expect(migration).toContain('CREATE TABLE "garnishes"');
    expect(migration).toContain('CREATE TABLE "substitutions"');
    expect(migration).toContain('CREATE TABLE "generation_records"');
    expect(migration).toContain('CREATE TABLE "generated_components"');
    expect(migration).toContain('CREATE TABLE "bartender_feedback"');
    expect(migration).toContain('CREATE TABLE "bar_inventories"');
    expect(migration).toContain('CREATE TABLE "favorites"');
    expect(migration).toContain('CREATE TABLE "collections"');
    expect(migration).toContain('CREATE TABLE "personal_notes"');
    expect(migration).toContain('CONSTRAINT "ingredients_ph_check" CHECK');
    expect(migration).toContain('CONSTRAINT "preparation_components_target_check" CHECK');
    expect(migration).toContain('CONSTRAINT "generation_records_score_check" CHECK');
    expect(migration).toContain('CONSTRAINT "favorites_target_check" CHECK');
    expect(migration).toContain('CREATE INDEX "cocktails_name_trgm_idx"');
  });
});
