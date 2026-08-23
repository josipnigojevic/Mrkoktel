export type VolumeUnit = "ml" | "cl" | "us-oz" | "tsp" | "barspoon";

const MILLILITRES_PER_UNIT: Readonly<Record<VolumeUnit, number>> = {
  ml: 1,
  cl: 10,
  "us-oz": 29.5735295625,
  tsp: 4.92892159375,
  barspoon: 5,
};

export const toMillilitres = (value: number, unit: VolumeUnit): number => {
  assertFiniteNonNegative(value, "volume");
  return value * MILLILITRES_PER_UNIT[unit];
};

export const fromMillilitres = (millilitres: number, unit: VolumeUnit): number => {
  assertFiniteNonNegative(millilitres, "volume");
  return millilitres / MILLILITRES_PER_UNIT[unit];
};

export const volumeToMass = (millilitres: number, densityGPerMl: number | null): number | null => {
  assertFiniteNonNegative(millilitres, "volume");
  if (densityGPerMl === null) return null;
  if (!Number.isFinite(densityGPerMl) || densityGPerMl <= 0) {
    throw new RangeError("density must be positive when supplied");
  }
  return millilitres * densityGPerMl;
};

export const massToVolume = (grams: number, densityGPerMl: number | null): number | null => {
  assertFiniteNonNegative(grams, "mass");
  if (densityGPerMl === null) return null;
  if (!Number.isFinite(densityGPerMl) || densityGPerMl <= 0) {
    throw new RangeError("density must be positive when supplied");
  }
  return grams / densityGPerMl;
};

/** Central display rounding. Stored quantities remain unrounded canonical ml. */
export const roundBartenderVolume = (millilitres: number, unit: VolumeUnit): number => {
  assertFiniteNonNegative(millilitres, "volume");
  const displayed = fromMillilitres(millilitres, unit);
  let increment: number;
  if (unit === "us-oz") increment = displayed < 0.25 ? 0.0625 : 0.25;
  else if (unit === "ml") increment = displayed < 5 ? 0.5 : displayed < 15 ? 1 : 2.5;
  else if (unit === "cl") increment = 0.25;
  else increment = 0.25;
  return roundToIncrement(displayed, increment);
};

export const roundToIncrement = (value: number, increment: number): number => {
  if (!Number.isFinite(value) || !Number.isFinite(increment) || increment <= 0) {
    throw new RangeError("value must be finite and increment must be positive");
  }
  return Number((Math.round(value / increment) * increment).toFixed(6));
};

export const scaleAmounts = (amountsMl: readonly number[], factor: number): number[] => {
  if (!Number.isFinite(factor) || factor <= 0) throw new RangeError("scale factor must be positive");
  return amountsMl.map((amount) => {
    assertFiniteNonNegative(amount, "amount");
    return amount * factor;
  });
};

/** Parts are ratios relative to a caller-selected reference amount; they are never separately stored. */
export const amountInParts = (amountMl: number, referenceMl: number): number => {
  assertFiniteNonNegative(amountMl, "amount");
  if (!Number.isFinite(referenceMl) || referenceMl <= 0) {
    throw new RangeError("parts reference must be positive");
  }
  return amountMl / referenceMl;
};

const assertFiniteNonNegative = (value: number, label: string): void => {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(`${label} must be finite and non-negative`);
};
