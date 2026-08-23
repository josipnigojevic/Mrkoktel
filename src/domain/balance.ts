import { estimateDilution } from "./dilution";
import type {
  BalanceVector,
  GeneratedComponent,
  Ingredient,
  IngredientId,
  Technique,
} from "./types";

interface CompositionAccumulator {
  ethanolMl: number;
  sugarG: number;
  acidG: number;
  saltG: number;
  fatG: number;
  proteinG: number;
  bitternessImpact: number;
  bodyImpact: number;
  aromaImpact: number;
  flavorImpact: number;
  carbonationMlVolumes: number;
  known: number;
  expected: number;
  missing: string[];
}

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

export const calculateFinishedAbv = (
  alcoholicVolumes: readonly { readonly volumeMl: number; readonly abvPercent: number }[],
  nonAlcoholicVolumeMl: number,
  addedWaterMl: number,
): number => {
  if (nonAlcoholicVolumeMl < 0 || addedWaterMl < 0) throw new RangeError("volumes cannot be negative");
  const ethanolMl = alcoholicVolumes.reduce((total, item) => {
    if (item.volumeMl < 0 || item.abvPercent < 0 || item.abvPercent > 100) {
      throw new RangeError("alcoholic volume and ABV are outside valid ranges");
    }
    return total + item.volumeMl * (item.abvPercent / 100);
  }, 0);
  const alcoholicLiquidMl = alcoholicVolumes.reduce((total, item) => total + item.volumeMl, 0);
  const finalVolumeMl = alcoholicLiquidMl + nonAlcoholicVolumeMl + addedWaterMl;
  return finalVolumeMl === 0 ? 0 : (ethanolMl / finalVolumeMl) * 100;
};

export const computeBalance = (
  components: readonly GeneratedComponent[],
  ingredients: ReadonlyMap<IngredientId, Ingredient>,
  technique: Technique,
): BalanceVector => {
  const preDilutionVolumeMl = components.reduce((sum, component) => sum + component.amountMl, 0);
  const dilutionBaseVolumeMl = components
    .filter((component) => component.additionStage === "pre-chill")
    .reduce((sum, component) => sum + component.amountMl, 0);
  const dilution = estimateDilution(dilutionBaseVolumeMl, technique);
  const finalVolumeMl = preDilutionVolumeMl + dilution.addedWaterMl;
  const values: CompositionAccumulator = {
    ethanolMl: 0,
    sugarG: 0,
    acidG: 0,
    saltG: 0,
    fatG: 0,
    proteinG: 0,
    bitternessImpact: 0,
    bodyImpact: 0,
    aromaImpact: 0,
    flavorImpact: 0,
    carbonationMlVolumes: 0,
    known: 0,
    expected: 0,
    missing: [],
  };

  for (const component of components) {
    const ingredient = ingredients.get(component.ingredientId);
    if (ingredient === undefined) throw new Error(`unknown ingredient: ${component.ingredientId}`);
    accumulate(values, ingredient, component.amountMl);
  }

  const abvPercent = finalVolumeMl === 0 || values.missing.some((item) => item.endsWith(":abv"))
    ? null
    : (values.ethanolMl / finalVolumeMl) * 100;
  const sugarGPerL = concentration(values.sugarG, finalVolumeMl, values.missing, ":sugar");
  const acidGPerL = concentration(values.acidG, finalVolumeMl, values.missing, ":acid");
  const saltGPerL = concentration(values.saltG, finalVolumeMl, values.missing, ":salt");
  const baseBitterness = knownImpact(values.bitternessImpact, values.missing, ":bitterness");
  const baseBody = knownImpact(values.bodyImpact, values.missing, ":body");
  const baseAroma = knownImpact(values.aromaImpact, values.missing, ":aroma");
  const carbonation = finalVolumeMl === 0 ? 0 : clamp01((values.carbonationMlVolumes / finalVolumeMl) / 3.5);

  const sweetness = sugarGPerL === null
    ? null
    : clamp01(sugarGPerL / 100 - (acidGPerL ?? 0) / 80 - (baseBitterness ?? 0) * 0.08);
  const acidity = acidGPerL === null
    ? null
    : clamp01(acidGPerL / 12 - (sugarGPerL ?? 0) / 650 + carbonation * 0.08);
  const salinity = saltGPerL === null ? null : clamp01(saltGPerL / 1.5);
  const bitterness = baseBitterness === null
    ? null
    : clamp01(baseBitterness - (salinity ?? 0) * 0.12);
  const alcoholHeat = abvPercent === null ? null : clamp01(abvPercent / 36 + carbonation * 0.05);
  const body = baseBody === null
    ? null
    : clamp01(baseBody * 0.7 + (sugarGPerL ?? 0) / 500 + (values.fatG + values.proteinG) / 20);
  const aroma = baseAroma;
  const texture = baseBody === null
    ? null
    : clamp01(baseBody * 0.55 + (values.fatG + values.proteinG) / 15 + values.flavorImpact * 0.05);

  return {
    preDilutionVolumeMl,
    dilutionBaseVolumeMl,
    addedWaterMl: dilution.addedWaterMl,
    dilutionRatio: dilution.dilutionRatio,
    finalWaterShare: preDilutionVolumeMl + dilution.addedWaterMl === 0
      ? 0
      : dilution.addedWaterMl / (preDilutionVolumeMl + dilution.addedWaterMl),
    finalVolumeMl,
    ethanolMl: values.ethanolMl,
    abvPercent,
    sugarGPerL,
    acidGPerL,
    saltGPerL,
    bitterness,
    sweetness,
    acidity,
    alcoholHeat,
    salinity,
    body,
    aroma,
    texture,
    carbonation,
    dataCompleteness: values.expected === 0 ? 1 : values.known / values.expected,
    missingProperties: [...new Set(values.missing)].sort(),
  };
};

const accumulate = (target: CompositionAccumulator, ingredient: Ingredient, amountMl: number): void => {
  if (!Number.isFinite(amountMl) || amountMl <= 0) throw new RangeError("component amounts must be positive");
  addLinear(target, ingredient, "abvPercent", "abv", amountMl, (value) => {
    target.ethanolMl += amountMl * (value / 100);
  });
  addLinear(target, ingredient, "sugarGPerMl", "sugar", amountMl, (value) => {
    target.sugarG += amountMl * value;
  });
  addLinear(target, ingredient, "titratableAcidGPerMl", "acid", amountMl, (value) => {
    target.acidG += amountMl * value;
  });
  addLinear(target, ingredient, "saltGPerMl", "salt", amountMl, (value) => {
    target.saltG += amountMl * value;
  });
  addLinear(target, ingredient, "fatGPerMl", "fat", amountMl, (value) => {
    target.fatG += amountMl * value;
  });
  addLinear(target, ingredient, "proteinGPerMl", "protein", amountMl, (value) => {
    target.proteinG += amountMl * value;
  });

  const doseScale = Math.min(2, amountMl / ingredient.sensoryReferenceDoseMl);
  addImpact(target, ingredient, "bitterness", "bitterness", doseScale, (value) => {
    target.bitternessImpact += value;
  });
  addImpact(target, ingredient, "body", "body", doseScale, (value) => {
    target.bodyImpact += value;
  });
  addImpact(target, ingredient, "aroma", "aroma", doseScale, (value) => {
    target.aromaImpact += value;
  });
  addImpact(target, ingredient, "flavorIntensity", "flavor", doseScale, (value) => {
    target.flavorImpact += value;
  });
  addLinear(target, ingredient, "carbonationVolumes", "carbonation", amountMl, (value) => {
    target.carbonationMlVolumes += amountMl * value * 0.85;
  });
};

type NullableNumericKey = {
  [Key in keyof Ingredient]: Ingredient[Key] extends number | null ? Key : never;
}[keyof Ingredient];

const addLinear = (
  target: CompositionAccumulator,
  ingredient: Ingredient,
  key: NullableNumericKey,
  label: string,
  _amountMl: number,
  write: (value: number) => void,
): void => {
  target.expected += 1;
  const value = ingredient[key];
  if (typeof value !== "number") {
    target.missing.push(`${ingredient.id}:${label}`);
    return;
  }
  target.known += 1;
  write(value);
};

const addImpact = (
  target: CompositionAccumulator,
  ingredient: Ingredient,
  key: NullableNumericKey,
  label: string,
  doseScale: number,
  write: (value: number) => void,
): void => {
  addLinear(target, ingredient, key, label, doseScale, (value) => write(value * doseScale));
};

const concentration = (
  grams: number,
  finalVolumeMl: number,
  missing: readonly string[],
  suffix: string,
): number | null => {
  if (missing.some((item) => item.endsWith(suffix))) return null;
  return finalVolumeMl === 0 ? 0 : (grams / finalVolumeMl) * 1_000;
};

const knownImpact = (
  value: number,
  missing: readonly string[],
  suffix: string,
): number | null => (missing.some((item) => item.endsWith(suffix)) ? null : clamp01(value));
