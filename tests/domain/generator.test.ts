import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  ARCHETYPES,
  REFERENCE_CATALOG,
  SeededRandom,
  asArchetypeId,
  asIngredientId,
  generateCocktail,
  modifyCocktail,
  reoptimizeCocktail,
  type GeneratedCocktail,
} from "@/domain";

const expectCocktail = (result: ReturnType<typeof generateCocktail>): GeneratedCocktail => {
  expect(result.ok, result.ok ? undefined : JSON.stringify(result)).toBe(true);
  if (!result.ok) throw new Error(result.message);
  return result.cocktail;
};

describe("stable seeded generation", () => {
  it("reproduces the complete result for the same version, catalog, constraints, and seed", () => {
    const request = { seed: "repeatable", constraints: { allowExperimental: true } } as const;
    expect(generateCocktail(request)).toEqual(generateCocktail(request));
  });

  it("uses independent random substreams", () => {
    const a = new SeededRandom("root");
    const recipeBefore = a.fork("recipe").next();
    a.fork("name").next();
    a.fork("name").next();
    expect(a.fork("recipe").next()).toBe(recipeBefore);
  });

  it("keeps recipe selection stable when only the naming collision set changes", () => {
    const first = expectCocktail(generateCocktail({ seed: "name-stream", constraints: { allowExperimental: true } }));
    const second = expectCocktail(generateCocktail({
      seed: "name-stream",
      constraints: { allowExperimental: true, reservedNames: [first.name] },
    }));
    expect(second.components).toEqual(first.components);
    expect(second.balance).toEqual(first.balance);
    expect(second.name).not.toBe(first.name);
  });
});

describe("generator behavior", () => {
  it.each(ARCHETYPES.map((item) => [item.id, item.name] as const))(
    "generates a valid %s (%s)",
    (archetypeId) => {
      const cocktail = expectCocktail(generateCocktail({
        seed: `archetype-${archetypeId}`,
        constraints: { archetypeIds: [archetypeId], allowExperimental: true },
      }));
      expect(cocktail.archetypeId).toBe(archetypeId);
      expect(cocktail.trace.validations.some((issue) => issue.severity === "error")).toBe(false);
      expect(cocktail.score.total).toBeGreaterThanOrEqual(60);
    },
  );

  it("produces an actually zero-proof highball from expanded component metadata", () => {
    const cocktail = expectCocktail(generateCocktail({
      seed: "zero-proof-regression",
      constraints: { archetypeIds: [asArchetypeId("zero-proof-highball")], allowExperimental: true },
    }));
    expect(cocktail.balance.abvPercent).toBe(0);
    expect(cocktail.components.some((item) => item.ingredientId === asIngredientId("strong-black-tea"))).toBe(true);
    expect(cocktail.components.some((item) => item.additionStage === "post-chill")).toBe(true);
  });

  it("builds a tropical swizzle around fruit and a non-carbonated lengthener", () => {
    const cocktail = expectCocktail(generateCocktail({
      seed: "tropical-regression",
      constraints: { archetypeIds: [asArchetypeId("tropical-swizzle")], allowExperimental: true },
    }));
    expect(cocktail.technique).toBe("swizzle");
    expect(cocktail.ice).toBe("crushed");
    expect(cocktail.components.map((item) => item.ingredientId)).toContain(asIngredientId("pineapple-juice"));
    expect(cocktail.components.map((item) => item.ingredientId)).toContain(asIngredientId("coconut-water"));
  });

  it("honors inventory, required ingredients, and exclusions", () => {
    const available = ["white-rum", "lime-juice", "simple-syrup"].map(asIngredientId);
    const cocktail = expectCocktail(generateCocktail({
      seed: "inventory",
      constraints: {
        archetypeIds: [asArchetypeId("sour")],
        availableIngredientIds: available,
        requiredIngredientIds: [asIngredientId("white-rum")],
        excludedIngredientIds: [asIngredientId("lemon-juice")],
        allowExperimental: true,
      },
    }));
    expect(cocktail.components.map((item) => item.ingredientId).sort()).toEqual([...available].sort());
  });

  it("does not silently relax contradictory inventory constraints", () => {
    const result = generateCocktail({
      seed: "impossible",
      constraints: {
        requiredIngredientIds: [asIngredientId("white-rum")],
        availableIngredientIds: [asIngredientId("london-dry-gin")],
      },
    });
    expect(result).toEqual(expect.objectContaining({ ok: false, code: "INVALID_CONSTRAINTS" }));
  });

  it("rebuilds around locked identities", () => {
    const original = expectCocktail(generateCocktail({
      seed: "lock-original",
      constraints: { archetypeIds: [asArchetypeId("sour")], allowExperimental: true },
    }));
    const locked = original.components.slice(0, 2).map((item) => item.ingredientId);
    const rebuiltResult = reoptimizeCocktail(original, {
      seed: "lock-rebuild",
      lockedIngredientIds: locked,
      allowExperimental: true,
    });
    const rebuilt = expectCocktail(rebuiltResult);
    expect(locked.every((id) => rebuilt.components.some((item) => item.ingredientId === id))).toBe(true);
    expect(rebuilt.trace.validations.some((item) => item.severity === "error")).toBe(false);
  });

  it("re-optimizes the whole vector for directional modifications", () => {
    const original = expectCocktail(generateCocktail({
      seed: "modify-original",
      constraints: {
        archetypeIds: [asArchetypeId("sour")],
        requiredIngredientIds: [
          asIngredientId("white-rum"),
          asIngredientId("lime-juice"),
          asIngredientId("simple-syrup"),
        ],
        allowExperimental: true,
      },
    }));
    const sweeter = expectCocktail(modifyCocktail(original, "sweeter", "modify-sweeter"));
    const drier = expectCocktail(modifyCocktail(original, "drier", "modify-drier"));
    const stronger = expectCocktail(modifyCocktail(original, "stronger", "modify-stronger"));
    const weaker = expectCocktail(modifyCocktail(original, "weaker", "modify-weaker"));
    const moreAcidic = expectCocktail(modifyCocktail(original, "more-acidic", "modify-acid-up"));
    const lessAcidic = expectCocktail(modifyCocktail(original, "less-acidic", "modify-acid-down"));
    expect(sweeter.balance.sugarGPerL).not.toBeNull();
    expect(drier.balance.sugarGPerL).not.toBeNull();
    expect((sweeter.balance.sugarGPerL ?? 0)).toBeGreaterThan(original.balance.sugarGPerL ?? 0);
    expect((drier.balance.sugarGPerL ?? Infinity)).toBeLessThan(original.balance.sugarGPerL ?? Infinity);
    expect((stronger.balance.abvPercent ?? 0)).toBeGreaterThan(original.balance.abvPercent ?? 0);
    expect((weaker.balance.abvPercent ?? Infinity)).toBeLessThan(original.balance.abvPercent ?? Infinity);
    expect((moreAcidic.balance.acidGPerL ?? 0)).toBeGreaterThan(original.balance.acidGPerL ?? 0);
    expect((lessAcidic.balance.acidGPerL ?? Infinity)).toBeLessThan(original.balance.acidGPerL ?? Infinity);
  });
});

describe("regression and invariants", () => {
  it("pins the generator-v1 regression case", () => {
    const cocktail = expectCocktail(generateCocktail({
      seed: "regression-v1",
      constraints: {
        archetypeIds: [asArchetypeId("sour")],
        requiredIngredientIds: [
          asIngredientId("white-rum"),
          asIngredientId("lime-juice"),
          asIngredientId("simple-syrup"),
        ],
        allowExperimental: true,
      },
    }));
    expect({
      generatorVersion: cocktail.generatorVersion,
      rngVersion: cocktail.rngVersion,
      catalogVersion: cocktail.catalogVersion,
      name: cocktail.name,
      archetype: cocktail.archetypeId,
      components: cocktail.components.map((item) => [item.ingredientId, item.amountMl]),
    }).toEqual({
      generatorVersion: "cocktail-engine-1.0.0",
      rngVersion: "fnv1a32-mulberry32-v1",
      catalogVersion: "reference-catalog-1",
      name: "Sunlit Sour",
      archetype: "sour",
      components: [
        ["lime-juice", 25],
        ["simple-syrup", 17.5],
        ["white-rum", 50],
      ],
    });
  });

  it("maintains hard invariants across generated seeds", () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 100_000 }), (seed) => {
      const result = generateCocktail({ seed, constraints: { allowExperimental: true } });
      if (!result.ok) return false;
      const cocktail = result.cocktail;
      const ids = cocktail.components.map((item) => item.ingredientId);
      const archetype = ARCHETYPES.find((item) => item.id === cocktail.archetypeId);
      return archetype !== undefined
        && cocktail.components.every((item) => item.amountMl > 0 && Number.isFinite(item.amountMl))
        && new Set(ids).size === ids.length
        && cocktail.balance.finalVolumeMl > 0
        && cocktail.balance.finalVolumeMl < 400
        && cocktail.balance.abvPercent !== null
        && cocktail.balance.abvPercent >= 0
        && cocktail.balance.abvPercent <= 60
        && cocktail.score.total >= 60
        && cocktail.score.total <= 100
        && !cocktail.trace.validations.some((issue) => issue.severity === "error")
        && archetype.slots.filter((slot) => slot.required).every(
          (slot) => cocktail.components.some((component) => component.slotId === slot.id),
        );
    }), { numRuns: 60, seed: 20_260_823 });
  });

  it("never emits a canonical collision from the built-in reserved set", () => {
    const canonical = new Set(["negroni", "manhattan", "daiquiri", "martini", "margarita", "old fashioned"]);
    for (let seed = 0; seed < 50; seed += 1) {
      const cocktail = expectCocktail(generateCocktail({ seed, constraints: { allowExperimental: true } }));
      expect(canonical.has(cocktail.name.toLocaleLowerCase("en"))).toBe(false);
      expect(cocktail.description).toContain(cocktail.archetypeName.toLowerCase());
      expect(cocktail.whyThisWorks).toContain(cocktail.archetypeName);
      expect(cocktail.trace.garnish).toEqual(cocktail.garnish);
      if (cocktail.garnish !== null) {
        expect(cocktail.garnish.basis).toBe("procedural-recommendation");
      }
    }
  });

  it("uses only catalog ingredient IDs", () => {
    const known = new Set(REFERENCE_CATALOG.ingredients.map((item) => item.id));
    const cocktail = expectCocktail(generateCocktail({ seed: "known-catalog", constraints: { allowExperimental: true } }));
    expect(cocktail.components.every((item) => known.has(item.ingredientId))).toBe(true);
  });
});
