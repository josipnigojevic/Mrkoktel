import type {
  Archetype,
  BalanceVector,
  Confidence,
  FlavorEvaluation,
  GeneratedComponent,
  Ingredient,
  IngredientId,
  ScoreBreakdown,
  TargetRange,
  ValidationIssue,
} from "./types";

export const SCORE_WEIGHTS = {
  archetypeAndRatio: 22,
  balance: 20,
  flavor: 15,
  roleCoverage: 10,
  physicalAndTechnique: 10,
  focusAndComplexity: 8,
  aromaBodyTexture: 7,
  servingFormat: 4,
  dataConfidence: 4,
} as const;

export const REJECTION_SCORE = 60;

export const scoreCandidate = (
  archetype: Archetype,
  components: readonly GeneratedComponent[],
  balance: BalanceVector,
  flavor: FlavorEvaluation,
  ingredients: ReadonlyMap<IngredientId, Ingredient>,
  issues: readonly ValidationIssue[],
): ScoreBreakdown => {
  const ratioFit = mean(
    components.map((component) => {
      const slot = archetype.slots.find((item) => item.id === component.slotId);
      if (slot === undefined) return 0;
      const halfSpan = Math.max(slot.amountMl.target - slot.amountMl.min, slot.amountMl.max - slot.amountMl.target, 1);
      return clamp01(1 - Math.abs(component.amountMl - slot.amountMl.target) / halfSpan);
    }),
  );
  const requiredSlots = archetype.slots.filter((slot) => slot.required);
  const coveredRequired = requiredSlots.filter((slot) => components.some((component) => component.slotId === slot.id)).length;
  const roleCoverageRatio = requiredSlots.length === 0 ? 1 : coveredRequired / requiredSlots.length;

  const balanceFits = [
    targetFit(balance.finalVolumeMl, archetype.targets.finalVolumeMl),
    nullableTargetFit(balance.abvPercent, archetype.targets.abvPercent),
    nullableTargetFit(balance.sugarGPerL, archetype.targets.sugarGPerL),
    nullableTargetFit(balance.acidGPerL, archetype.targets.acidGPerL),
    nullableTargetFit(balance.bitterness, archetype.targets.bitterness),
    nullableTargetFit(balance.salinity, archetype.targets.salinity),
  ];
  const sensoryFits = [
    nullableTargetFit(balance.body, archetype.targets.body),
    nullableTargetFit(balance.aroma, archetype.targets.aroma),
    nullableTargetFit(balance.texture, archetype.targets.body),
  ];
  const warnings = issues.filter((issue) => issue.severity === "warning").length;
  const physicalFit = clamp01(1 - warnings * 0.12);

  const ingredientCountDistance = Math.abs(components.length - archetype.ingredientCount.preferred);
  const countFit = clamp01(1 - ingredientCountDistance / Math.max(1, archetype.ingredientCount.max));
  const flavorRedundancy = calculateFlavorRedundancy(components, ingredients);
  const focusFit = clamp01(countFit * 0.65 + (1 - flavorRedundancy) * 0.35);
  const servingFit = nullableTargetFit(balance.carbonation, archetype.targets.carbonation);

  const normalized = {
    archetypeAndRatio: ratioFit,
    balance: mean(balanceFits),
    flavor: clamp01(flavor.score * 0.75 + flavor.coverage * 0.25),
    roleCoverage: roleCoverageRatio,
    physicalAndTechnique: physicalFit,
    focusAndComplexity: focusFit,
    aromaBodyTexture: mean(sensoryFits),
    servingFormat: servingFit,
    dataConfidence: balance.dataCompleteness,
  };
  const weighted = {
    archetypeAndRatio: normalized.archetypeAndRatio * SCORE_WEIGHTS.archetypeAndRatio,
    balance: normalized.balance * SCORE_WEIGHTS.balance,
    flavor: normalized.flavor * SCORE_WEIGHTS.flavor,
    roleCoverage: normalized.roleCoverage * SCORE_WEIGHTS.roleCoverage,
    physicalAndTechnique: normalized.physicalAndTechnique * SCORE_WEIGHTS.physicalAndTechnique,
    focusAndComplexity: normalized.focusAndComplexity * SCORE_WEIGHTS.focusAndComplexity,
    aromaBodyTexture: normalized.aromaBodyTexture * SCORE_WEIGHTS.aromaBodyTexture,
    servingFormat: normalized.servingFormat * SCORE_WEIGHTS.servingFormat,
    dataConfidence: normalized.dataConfidence * SCORE_WEIGHTS.dataConfidence,
  };
  const total = Object.values(weighted).reduce((sum, value) => sum + value, 0);
  return {
    ...mapRounded(weighted),
    total: roundScore(total),
  };
};

export const classifyConfidence = (
  score: ScoreBreakdown,
  balance: BalanceVector,
  flavor: FlavorEvaluation,
): Confidence | null => {
  if (score.total < REJECTION_SCORE) return null;
  if (score.total >= 82 && balance.dataCompleteness >= 0.9 && flavor.coverage >= 0.55) return "high";
  if (score.total >= 70) return "medium";
  return "experimental";
};

export const targetFit = (value: number, target: TargetRange): number => {
  if (value < target.hardMin || value > target.hardMax) return 0;
  if (value >= target.idealMin && value <= target.idealMax) return 1;
  if (value < target.idealMin) {
    const span = target.idealMin - target.hardMin;
    return span === 0 ? 1 : clamp01((value - target.hardMin) / span);
  }
  const span = target.hardMax - target.idealMax;
  return span === 0 ? 1 : clamp01((target.hardMax - value) / span);
};

const nullableTargetFit = (value: number | null, target: TargetRange): number =>
  value === null ? 0.35 : targetFit(value, target);

const calculateFlavorRedundancy = (
  components: readonly GeneratedComponent[],
  ingredients: ReadonlyMap<IngredientId, Ingredient>,
): number => {
  let comparisons = 0;
  let redundancy = 0;
  for (let left = 0; left < components.length; left += 1) {
    const aComponent = components[left];
    if (aComponent === undefined) continue;
    const a = ingredients.get(aComponent.ingredientId);
    if (a === undefined) continue;
    for (let right = left + 1; right < components.length; right += 1) {
      const bComponent = components[right];
      if (bComponent === undefined) continue;
      const b = ingredients.get(bComponent.ingredientId);
      if (b === undefined) continue;
      comparisons += 1;
      const union = new Set([...a.flavors, ...b.flavors]);
      const shared = a.flavors.filter((flavor) => b.flavors.includes(flavor)).length;
      redundancy += union.size === 0 ? 0 : shared / union.size;
    }
  }
  return comparisons === 0 ? 0 : redundancy / comparisons;
};

const mean = (values: readonly number[]): number =>
  values.length === 0 ? 1 : values.reduce((sum, value) => sum + value, 0) / values.length;

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

const roundScore = (value: number): number => Number(value.toFixed(3));

const mapRounded = <T extends Record<string, number>>(record: T): T =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [key, roundScore(value)])) as T;
