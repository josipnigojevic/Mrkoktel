import { readFile } from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { loadSeedKnowledge } from "../../src/data";
import {
  compareStableText,
  ingredientQuantitativeProjection,
  planSeedFormulationVersion,
  preserveCuratedScalar,
  SEED_FORMULATION_VERSION_LABEL,
  type SeedOwnedFormulationVersion,
} from "../../src/db/seed";

const scope = {
  cocktailId: "cocktail-a",
  sourceId: "source-a",
  sourceLocator: "https://example.test/a",
};

function version(
  value: Partial<SeedOwnedFormulationVersion> & Pick<SeedOwnedFormulationVersion, "id" | "fingerprint" | "status" | "updatedAt">,
): SeedOwnedFormulationVersion {
  return {
    cocktailId: scope.cocktailId,
    sourceId: scope.sourceId,
    sourceLocator: scope.sourceLocator,
    versionLabel: SEED_FORMULATION_VERSION_LABEL,
    ...value,
  };
}

describe("database seed hardening", () => {
  it("stores sugar in matching-unit columns and leaves unsupported measurements unknown", async () => {
    const seed = await loadSeedKnowledge();
    const simpleSyrup = seed.ingredients.ingredients.find(({ id }) => id === "simple-syrup-1-1");
    const bitterAperitif = seed.ingredients.ingredients.find(({ id }) => id === "red-bitter-aperitif");

    expect(simpleSyrup).toBeDefined();
    expect(ingredientQuantitativeProjection(simpleSyrup!)).toEqual({
      sugarGPer100Ml: "61.5",
      sugarGPer100G: "50",
      brix: null,
      ph: null,
      bitterness: null,
      viscosityMpaS: null,
    });
    expect(bitterAperitif).toBeDefined();
    expect(ingredientQuantitativeProjection(bitterAperitif!).bitterness).toBeNull();
  });

  it("orders UUID-like identifiers without locale-dependent collation", () => {
    const ids = [
      "f0000000-0000-0000-0000-000000000000",
      "10000000-0000-0000-0000-000000000000",
      "a0000000-0000-0000-0000-000000000000",
    ];
    expect(ids.toSorted(compareStableText)).toEqual([
      "10000000-0000-0000-0000-000000000000",
      "a0000000-0000-0000-0000-000000000000",
      "f0000000-0000-0000-0000-000000000000",
    ]);
  });

  it("fills unknown scalar values without overwriting curated values", () => {
    expect(preserveCuratedScalar(null, "61.5")).toBe("61.5");
    expect(preserveCuratedScalar("63.2", "61.5")).toBe("63.2");
    expect(preserveCuratedScalar("4.1", null)).toBe("4.1");
  });

  it("supersedes only former current versions for the same cocktail", () => {
    const plan = planSeedFormulationVersion(
      [
        version({ id: "old-review", fingerprint: "old-a", status: "review", updatedAt: new Date("2026-08-23T11:00:00Z") }),
        version({ id: "old-published", fingerprint: "old-b", status: "published", updatedAt: new Date("2026-08-23T12:00:00Z") }),
        version({ id: "already-done", fingerprint: "old-c", status: "superseded", updatedAt: new Date("2026-08-23T13:00:00Z") }),
        version({
          id: "other-cocktail",
          cocktailId: "cocktail-b",
          fingerprint: "other",
          status: "published",
          updatedAt: new Date("2026-08-23T14:00:00Z"),
        }),
      ],
      "new-current",
      scope,
    );

    expect(plan).toEqual({
      existingVersionId: undefined,
      supersedesId: "old-published",
      formerCurrentIds: ["old-published", "old-review"],
    });
  });

  it("reactivates a historical fingerprint without creating a supersedes cycle", () => {
    const plan = planSeedFormulationVersion(
      [
        version({ id: "a", fingerprint: "fingerprint-a", status: "superseded", updatedAt: new Date("2026-08-23T10:00:00Z") }),
        version({ id: "b", fingerprint: "fingerprint-b", status: "published", updatedAt: new Date("2026-08-23T11:00:00Z") }),
      ],
      "fingerprint-a",
      scope,
    );

    expect(plan).toEqual({
      existingVersionId: "a",
      supersedesId: undefined,
      formerCurrentIds: ["b"],
    });
  });

  it("treats a source-locator change as a new version of the same cocktail", () => {
    const plan = planSeedFormulationVersion(
      [
        version({
          id: "old-source",
          sourceId: "source-old",
          sourceLocator: "https://example.test/old",
          fingerprint: "unchanged-recipe",
          status: "published",
          updatedAt: new Date("2026-08-23T10:00:00Z"),
        }),
      ],
      "unchanged-recipe",
      scope,
    );

    expect(plan).toEqual({
      existingVersionId: undefined,
      supersedesId: "old-source",
      formerCurrentIds: ["old-source"],
    });
  });

  it("ships an additive migration for the honest sugar units", async () => {
    const migration = await readFile(path.resolve("drizzle/0001_seed_sugar_fields.sql"), "utf8");
    expect(migration).toContain('ADD COLUMN "sugar_g_per_100_ml" numeric(8, 3)');
    expect(migration).toContain('ADD COLUMN "sugar_g_per_100_g" numeric(8, 3)');
  });
});
