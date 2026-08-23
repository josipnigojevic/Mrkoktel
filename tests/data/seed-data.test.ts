import { describe, expect, it } from "vitest";

import { loadSeedKnowledge, parseSeedKnowledge } from "@/data";

describe("seed knowledge", () => {
  it("loads the complete strict bundle", async () => {
    const seed = await loadSeedKnowledge();

    expect(seed.manifest.unknownValuePolicy).toBe("null-not-zero");
    expect(seed.ingredients.ingredients.length).toBeGreaterThanOrEqual(35);
    expect(seed.cocktails.formulations.length).toBeGreaterThanOrEqual(15);
    expect(seed.relationships.relationships.length).toBeGreaterThanOrEqual(30);
    expect(seed.substitutions.substitutions.length).toBeGreaterThanOrEqual(12);
    expect(seed.preparations.preparations.length).toBeGreaterThanOrEqual(4);
  });

  it("keeps quantified estimates bounded, sourced, and confidence-labelled", async () => {
    const seed = await loadSeedKnowledge();
    let rangeCount = 0;
    let nullCount = 0;

    for (const ingredient of seed.ingredients.ingredients) {
      expect(ingredient.roleContributions.length).toBeGreaterThanOrEqual(2);
      for (const range of Object.values(ingredient.composition)) {
        if (range === null) {
          nullCount += 1;
          continue;
        }
        rangeCount += 1;
        expect(range.min).toBeLessThanOrEqual(range.typical);
        expect(range.typical).toBeLessThanOrEqual(range.max);
        expect(range.sourceIds.length).toBeGreaterThan(0);
        expect(["low", "medium", "high"]).toContain(range.confidence);
      }
    }

    expect(rangeCount).toBeGreaterThan(80);
    expect(nullCount).toBeGreaterThan(0);
  });

  it("uses only approved, provenance-backed flavor relationships", async () => {
    const seed = await loadSeedKnowledge();
    const sourceIds = new Set(seed.sources.sources.map(({ id }) => id));
    const pairKeys = new Set<string>();

    for (const relationship of seed.relationships.relationships) {
      expect(relationship.status).toBe("approved");
      expect(relationship.sourceIds.length).toBeGreaterThan(0);
      expect(relationship.sourceIds.every((id) => sourceIds.has(id))).toBe(true);
      const key = [relationship.ingredientAId, relationship.ingredientBId].sort().join(":");
      expect(pairKeys.has(key)).toBe(false);
      pairKeys.add(key);
    }
  });

  it("keeps substitutions structured and explicit about adjustments", async () => {
    const seed = await loadSeedKnowledge();

    for (const substitution of seed.substitutions.substitutions) {
      expect(substitution.quantityFactor.min).toBeLessThanOrEqual(
        substitution.quantityFactor.typical,
      );
      expect(substitution.quantityFactor.typical).toBeLessThanOrEqual(
        substitution.quantityFactor.max,
      );
      expect(substitution.roleCoverage.length).toBeGreaterThan(0);
      expect(substitution.adjustments.length).toBeGreaterThan(0);
      expect(substitution.note.length).toBeGreaterThan(0);
    }
  });

  it("keeps reference cocktails traceable to official IBA pages and contains no image fields", async () => {
    const seed = await loadSeedKnowledge();
    const sourcesById = new Map(seed.sources.sources.map((source) => [source.id, source]));

    for (const formulation of seed.cocktails.formulations) {
      const sourceRecords = formulation.sourceIds.map((id) => sourcesById.get(id));
      expect(
        sourceRecords.some(
          (source) =>
            source?.type === "official-canonical-recipe" &&
            source.url?.startsWith("https://iba-world.com/iba-cocktail/") === true,
        ),
      ).toBe(true);
      expect(formulation.methodSteps.length).toBeGreaterThan(0);
      expect("image" in formulation).toBe(false);
      expect("imageUrl" in formulation).toBe(false);
    }
  });

  it("rejects unknown fields instead of silently accepting them", async () => {
    const seed = await loadSeedKnowledge();
    const malformed = {
      ...seed,
      manifest: { ...seed.manifest, unexpected: true },
    };

    expect(() => parseSeedKnowledge(malformed)).toThrow();
  });

  it("preserves contextual dairy and egg constraints", async () => {
    const seed = await loadSeedKnowledge();
    const relationships = new Map(
      seed.relationships.relationships.map((relationship) => [relationship.id, relationship]),
    );

    expect(relationships.get("lemon-heavy-cream")?.relationship).toBe("context-dependent");
    expect(relationships.get("lemon-heavy-cream")?.conditions.length).toBeGreaterThan(0);
    expect(
      seed.ingredients.ingredients.find(({ id }) => id === "pasteurized-egg-white")?.physical
        .containsEgg,
    ).toBe(true);
  });
});
