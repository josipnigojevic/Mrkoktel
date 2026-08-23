import { describe, expect, it } from "vitest";
import {
  amountInParts,
  asIngredientId,
  calculateFinishedAbv,
  computeBalance,
  estimateDilution,
  fromMillilitres,
  massToVolume,
  roundBartenderVolume,
  scaleAmounts,
  toMillilitres,
  volumeToMass,
  type GeneratedComponent,
  type Ingredient,
} from "@/domain";

describe("canonical measurements", () => {
  it("round-trips US fluid ounces through canonical millilitres", () => {
    const millilitres = toMillilitres(2, "us-oz");
    expect(millilitres).toBeCloseTo(59.147059125, 9);
    expect(fromMillilitres(millilitres, "us-oz")).toBeCloseTo(2, 12);
  });

  it("rounds only for display using bartender-friendly increments", () => {
    expect(roundBartenderVolume(20.2, "ml")).toBe(20);
    expect(roundBartenderVolume(toMillilitres(0.6837219, "us-oz"), "us-oz")).toBe(0.75);
    expect(roundBartenderVolume(2.7, "ml")).toBe(2.5);
  });

  it("requires density for mass-volume conversion", () => {
    expect(volumeToMass(20, null)).toBeNull();
    expect(massToVolume(20, null)).toBeNull();
    expect(volumeToMass(20, 1.25)).toBe(25);
    expect(massToVolume(25, 1.25)).toBe(20);
    expect(() => volumeToMass(10, 0)).toThrow(RangeError);
  });

  it("preserves recipe ratios when scaling and deriving parts", () => {
    expect(scaleAmounts([60, 30, 22.5], 0.25)).toEqual([15, 7.5, 5.625]);
    expect(amountInParts(60, 30)).toBe(2);
    expect(amountInParts(22.5, 30)).toBe(0.75);
  });
});

describe("ABV and explicit dilution", () => {
  it("calculates finished ABV from final volume including added water", () => {
    expect(calculateFinishedAbv([{ volumeMl: 60, abvPercent: 40 }], 30, 30)).toBeCloseTo(20, 12);
  });

  it("defines dilution ratio and final water share as different quantities", () => {
    const stirred = estimateDilution(100, "stir");
    expect(stirred.addedWaterMl).toBe(44);
    expect(stirred.dilutionRatio).toBe(0.44);
    expect(stirred.finalWaterShare).toBeCloseTo(44 / 144, 12);
    expect(stirred.finalWaterShare).not.toBe(stirred.dilutionRatio);
  });

  it("propagates unknown ingredient measurements instead of treating them as zero", () => {
    const id = asIngredientId("unmeasured-house-preparation");
    const unmeasured: Ingredient = {
      id,
      name: "Unmeasured house preparation",
      family: "sweetener",
      roleAffinity: { sweetener: 1 },
      abvPercent: null,
      sugarGPerMl: null,
      titratableAcidGPerMl: null,
      saltGPerMl: null,
      densityGPerMl: null,
      bitterness: null,
      body: null,
      aroma: null,
      flavorIntensity: null,
      carbonationVolumes: null,
      fatGPerMl: null,
      proteinGPerMl: null,
      sensoryReferenceDoseMl: 15,
      flavors: [],
      physical: {},
    };
    const component: GeneratedComponent = {
      ingredientId: id,
      ingredientName: unmeasured.name,
      slotId: "sweet",
      assignedRole: "sweetener",
      amountMl: 15,
      additionStage: "pre-chill",
    };
    const balance = computeBalance([component], new Map([[id, unmeasured]]), "shake");
    expect(balance.abvPercent).toBeNull();
    expect(balance.sugarGPerL).toBeNull();
    expect(balance.dataCompleteness).toBe(0);
    expect(balance.missingProperties).toContain(`${id}:sugar`);
  });
});
