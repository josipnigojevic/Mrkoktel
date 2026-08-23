import type {
  Archetype,
  BalanceVector,
  GeneratedComponent,
  GeneratorConstraints,
  Ingredient,
  IngredientId,
  Technique,
  ValidationIssue,
} from "./types";

export const validatePhysicalAndTechnique = (
  components: readonly GeneratedComponent[],
  ingredients: ReadonlyMap<IngredientId, Ingredient>,
  technique: Technique,
): ValidationIssue[] => {
  const issues: ValidationIssue[] = [];
  const resolved = components.map((component) => ({ component, ingredient: ingredients.get(component.ingredientId) }));
  const hasMeaningfulAcid = resolved.some(
    ({ component, ingredient }) =>
      ingredient !== undefined
      && component.amountMl >= 5
      && (ingredient.roleAffinity.acid ?? 0) >= 0.5,
  );
  const dairy = resolved.filter(({ ingredient }) => ingredient?.physical.dairy === true);
  const egg = resolved.filter(
    ({ ingredient }) => ingredient?.physical.eggWhite === true || ingredient?.physical.wholeEgg === true,
  );
  const fat = resolved.filter(({ ingredient }) => ingredient?.physical.fat === true);
  const carbonated = resolved.filter(({ ingredient }) => ingredient?.physical.carbonated === true);
  const particles = resolved.filter(({ ingredient }) => ingredient?.physical.particles === true);

  if (hasMeaningfulAcid && dairy.length > 0) {
    issues.push({
      code: "UNCONTROLLED_ACID_DAIRY",
      message: "Acid and dairy require an explicit curdling, clarification, or stabilized technique.",
      severity: "error",
    });
  }
  if (egg.length > 0 && technique !== "shake" && technique !== "blend") {
    issues.push({
      code: "EGG_REQUIRES_AERATION",
      message: "Egg ingredients require a validated shaken or blended technique.",
      severity: "error",
    });
  }
  if (fat.length > 0 && technique === "stir") {
    issues.push({
      code: "FAT_NOT_INTEGRATED",
      message: "A direct fat-bearing ingredient will not reliably integrate by stirring.",
      severity: "error",
    });
  }
  if (carbonated.some(({ component }) => component.additionStage !== "post-chill") && technique !== "build") {
    issues.push({
      code: "CARBONATION_AGITATED",
      message: "Carbonated ingredients must be added after agitation.",
      severity: "error",
    });
  }
  if ((technique === "shake" || technique === "swizzle" || technique === "blend") && carbonated.length > 0) {
    issues.push({
      code: "CARBONATION_UNSAFE_TECHNIQUE",
      message: "Do not seal and agitate carbonated ingredients in an ordinary cocktail vessel.",
      severity: "error",
    });
  }
  if (particles.length > 0 && technique === "stir") {
    issues.push({
      code: "PARTICLES_REQUIRE_STRAINING",
      message: "Particle-rich ingredients need shaking and fine straining or an intentional crushed-ice serve.",
      severity: "warning",
    });
  }
  return issues;
};

export const validateCandidate = (
  archetype: Archetype,
  components: readonly GeneratedComponent[],
  balance: BalanceVector,
  ingredients: ReadonlyMap<IngredientId, Ingredient>,
  technique: Technique,
  constraints: GeneratorConstraints,
): ValidationIssue[] => {
  const issues: ValidationIssue[] = [...validatePhysicalAndTechnique(components, ingredients, technique)];
  if (!archetype.allowedTechniques.includes(technique)) {
    issues.push({ code: "TECHNIQUE_NOT_ALLOWED", message: `${technique} is not valid for ${archetype.name}.`, severity: "error" });
  }
  if (components.length < archetype.ingredientCount.min || components.length > archetype.ingredientCount.max) {
    issues.push({ code: "INGREDIENT_COUNT", message: "Ingredient count is outside archetype bounds.", severity: "error" });
  }
  if (new Set(components.map((item) => item.ingredientId)).size !== components.length) {
    issues.push({ code: "DUPLICATE_INGREDIENT", message: "A candidate contains the same ingredient more than once.", severity: "error" });
  }
  for (const component of components) {
    if (!Number.isFinite(component.amountMl) || component.amountMl <= 0) {
      issues.push({ code: "INVALID_QUANTITY", message: "Every component must have a positive finite amount.", severity: "error" });
    }
  }
  for (const slot of archetype.slots.filter((item) => item.required)) {
    if (!components.some((component) => component.slotId === slot.id)) {
      issues.push({ code: "MISSING_REQUIRED_ROLE", message: `Required ${slot.role} role is missing.`, severity: "error" });
    }
  }
  const componentIds = new Set(components.map((item) => item.ingredientId));
  for (const required of constraints.requiredIngredientIds ?? []) {
    if (!componentIds.has(required)) {
      issues.push({ code: "REQUIRED_INGREDIENT_MISSING", message: `Required ingredient ${required} is missing.`, severity: "error" });
    }
  }
  for (const excluded of constraints.excludedIngredientIds ?? []) {
    if (componentIds.has(excluded)) {
      issues.push({ code: "EXCLUDED_INGREDIENT_PRESENT", message: `Excluded ingredient ${excluded} is present.`, severity: "error" });
    }
  }
  validateTarget(issues, "FINAL_VOLUME", "final volume", balance.finalVolumeMl, archetype.targets.finalVolumeMl);
  validateNullableTarget(issues, "ABV", "ABV", balance.abvPercent, archetype.targets.abvPercent);
  validateNullableTarget(issues, "SUGAR", "sugar concentration", balance.sugarGPerL, archetype.targets.sugarGPerL);
  validateNullableTarget(issues, "ACID", "acid concentration", balance.acidGPerL, archetype.targets.acidGPerL);
  validateNullableTarget(issues, "BITTERNESS", "bitterness", balance.bitterness, archetype.targets.bitterness);
  validateNullableTarget(issues, "SALINITY", "salinity", balance.salinity, archetype.targets.salinity);
  validateNullableTarget(issues, "BODY", "body", balance.body, archetype.targets.body);
  validateNullableTarget(issues, "AROMA", "aroma", balance.aroma, archetype.targets.aroma);
  validateNullableTarget(issues, "CARBONATION", "carbonation", balance.carbonation, archetype.targets.carbonation);
  return issues;
};

const validateNullableTarget = (
  issues: ValidationIssue[],
  code: string,
  label: string,
  value: number | null,
  range: Archetype["targets"]["abvPercent"],
): void => {
  if (value === null) {
    issues.push({ code: `UNKNOWN_${code}`, message: `${label} cannot be calculated from current metadata.`, severity: "warning" });
    return;
  }
  validateTarget(issues, code, label, value, range);
};

const validateTarget = (
  issues: ValidationIssue[],
  code: string,
  label: string,
  value: number,
  range: Archetype["targets"]["abvPercent"],
): void => {
  if (value < range.hardMin || value > range.hardMax) {
    issues.push({ code: `${code}_OUT_OF_RANGE`, message: `${label} is outside the archetype hard range.`, severity: "error" });
  }
};

export const hasErrors = (issues: readonly ValidationIssue[]): boolean =>
  issues.some((issue) => issue.severity === "error");
