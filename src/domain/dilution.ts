import type { Technique } from "./types";

export interface DilutionModel {
  readonly technique: Technique;
  /** Added water divided by the volume actually chilled/agitated. */
  readonly minimumRatio: number;
  readonly expectedRatio: number;
  readonly maximumRatio: number;
  readonly assumption: string;
}

/**
 * Versioned starting priors for a cold serve. They are operator-dependent estimates, not exact
 * physical constants. A ratio of 0.50 means 50 ml added water per 100 ml chilled mixture.
 */
export const DILUTION_MODELS: Readonly<Record<Technique, DilutionModel>> = {
  build: {
    technique: "build",
    minimumRatio: 0.15,
    expectedRatio: 0.24,
    maximumRatio: 0.32,
    assumption: "Built over cold ice and served promptly.",
  },
  stir: {
    technique: "stir",
    minimumRatio: 0.35,
    expectedRatio: 0.44,
    maximumRatio: 0.5,
    assumption: "Cold mixing glass, cold ice, and a conventional stir to serving temperature.",
  },
  shake: {
    technique: "shake",
    minimumRatio: 0.45,
    expectedRatio: 0.54,
    maximumRatio: 0.62,
    assumption: "Vigorous 10-15 second shake with cold ice.",
  },
  "shake-and-top": {
    technique: "shake-and-top",
    minimumRatio: 0.45,
    expectedRatio: 0.54,
    maximumRatio: 0.62,
    assumption: "Only the non-carbonated core is shaken; sparkling ingredients are added afterward.",
  },
  swizzle: {
    technique: "swizzle",
    minimumRatio: 0.5,
    expectedRatio: 0.62,
    maximumRatio: 0.78,
    assumption: "Swizzled with crushed ice until the vessel frosts.",
  },
  blend: {
    technique: "blend",
    minimumRatio: 0.7,
    expectedRatio: 0.88,
    maximumRatio: 1,
    assumption: "Flash blended with measured ice; retained solid ice is outside final liquid volume.",
  },
};

export interface DilutionEstimate {
  readonly dilutionBaseVolumeMl: number;
  readonly addedWaterMl: number;
  readonly dilutionRatio: number;
  readonly finalWaterShare: number;
  readonly minimumAddedWaterMl: number;
  readonly maximumAddedWaterMl: number;
}

export const estimateDilution = (
  dilutionBaseVolumeMl: number,
  technique: Technique,
): DilutionEstimate => {
  if (!Number.isFinite(dilutionBaseVolumeMl) || dilutionBaseVolumeMl < 0) {
    throw new RangeError("dilution base volume must be finite and non-negative");
  }
  const model = DILUTION_MODELS[technique];
  const addedWaterMl = dilutionBaseVolumeMl * model.expectedRatio;
  const finalLiquidMl = dilutionBaseVolumeMl + addedWaterMl;
  return {
    dilutionBaseVolumeMl,
    addedWaterMl,
    dilutionRatio: model.expectedRatio,
    finalWaterShare: finalLiquidMl === 0 ? 0 : addedWaterMl / finalLiquidMl,
    minimumAddedWaterMl: dilutionBaseVolumeMl * model.minimumRatio,
    maximumAddedWaterMl: dilutionBaseVolumeMl * model.maximumRatio,
  };
};
