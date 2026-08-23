import { ARCHETYPES } from "./archetypes";
import { computeBalance } from "./balance";
import { REFERENCE_CATALOG } from "./catalog/reference";
import { compatibilityMap, evaluateFlavorCompatibility } from "./compatibility";
import { roundToIncrement } from "./measurements";
import { normalizeSeed, RNG_VERSION, SeededRandom } from "./prng";
import { classifyConfidence, REJECTION_SCORE, scoreCandidate, targetFit } from "./scoring";
import { generateDescription, generateProceduralName, generateWhyThisWorks, recommendGarnish } from "./text";
import type {
  Archetype,
  ArchetypeSlot,
  DomainCatalog,
  GeneratedCocktail,
  GeneratedComponent,
  GenerationFailure,
  GenerationRequest,
  GenerationResult,
  GeneratorConstraints,
  Ingredient,
  IngredientId,
  IngredientLock,
  Modification,
  TargetRange,
  ValidationIssue,
} from "./types";
import { hasErrors, validateCandidate } from "./validation";

export const GENERATOR_VERSION = "cocktail-engine-1.0.0";

export interface GeneratorLimits {
  readonly beamWidth: number;
  readonly maximumPoolPerSlot: number;
  readonly maximumEvaluatedCandidates: number;
}

export const DEFAULT_GENERATOR_LIMITS: GeneratorLimits = {
  beamWidth: 28,
  maximumPoolPerSlot: 14,
  maximumEvaluatedCandidates: 750,
};

interface SearchComponent extends GeneratedComponent {
  readonly lockedQuantity: boolean;
}

interface SearchState {
  readonly components: readonly SearchComponent[];
  readonly heuristic: number;
}

interface AcceptedCandidate {
  readonly archetype: Archetype;
  readonly components: readonly GeneratedComponent[];
  readonly balance: ReturnType<typeof computeBalance>;
  readonly flavor: ReturnType<typeof evaluateFlavorCompatibility>;
  readonly issues: readonly ValidationIssue[];
  readonly score: ReturnType<typeof scoreCandidate>;
  readonly confidence: NonNullable<ReturnType<typeof classifyConfidence>>;
}

export const generateCocktail = (
  request: GenerationRequest,
  catalog: DomainCatalog = REFERENCE_CATALOG,
  archetypes: readonly Archetype[] = ARCHETYPES,
  limits: GeneratorLimits = DEFAULT_GENERATOR_LIMITS,
): GenerationResult => {
  assertEngineInputs(catalog, archetypes, limits);
  const seed = normalizeSeed(request.seed);
  const constraints = normalizeConstraints(request.constraints);
  const ingredients = new Map(catalog.ingredients.map((item) => [item.id, item]));
  const invalid = validateConstraints(constraints, ingredients, archetypes);
  if (invalid !== null) return invalid;

  const rootRandom = new SeededRandom(seed);
  const allowedArchetypeIds = constraints.archetypeIds === undefined
    ? null
    : new Set(constraints.archetypeIds);
  const viableArchetypes = archetypes
    .filter((item) => allowedArchetypeIds === null || allowedArchetypeIds.has(item.id))
    .sort((a, b) => a.id.localeCompare(b.id));
  if (viableArchetypes.length === 0) {
    return failure("NO_VIABLE_ARCHETYPE", "No known archetype satisfies the requested family constraint.");
  }

  const accepted: AcceptedCandidate[] = [];
  const rejections = new Map<string, number>();
  let evaluatedCandidates = 0;

  for (const originalArchetype of viableArchetypes) {
    if (evaluatedCandidates >= limits.maximumEvaluatedCandidates) break;
    const archetype = applyModifications(originalArchetype, constraints.modifications ?? []);
    const states = buildIngredientStates(
      archetype,
      constraints,
      catalog,
      ingredients,
      rootRandom.fork(`ingredients:${archetype.id}`),
      limits,
    );
    if (states.length === 0) {
      increment(rejections, "UNFILLABLE_ARCHETYPE");
      continue;
    }

    for (const state of states) {
      if (evaluatedCandidates >= limits.maximumEvaluatedCandidates) break;
      evaluatedCandidates += 1;
      const optimized = optimizeQuantities(
        archetype,
        state.components,
        ingredients,
        rootRandom.fork(`quantities:${archetype.id}:${stateSignature(state)}`),
      );
      const components: readonly GeneratedComponent[] = optimized.map((item) => ({
        ingredientId: item.ingredientId,
        ingredientName: item.ingredientName,
        slotId: item.slotId,
        assignedRole: item.assignedRole,
        amountMl: item.amountMl,
        additionStage: item.additionStage,
      }));
      const balance = computeBalance(components, ingredients, archetype.defaultTechnique);
      const flavor = evaluateFlavorCompatibility(components, ingredients, catalog.compatibility);
      const issues = validateCandidate(
        archetype,
        components,
        balance,
        ingredients,
        archetype.defaultTechnique,
        constraints,
      );
      if (flavor.conflicts.some((item) => item.weight <= -0.8)) {
        issues.push({
          code: "STRONG_FLAVOR_CONFLICT",
          message: "A reviewed strong flavor conflict is present.",
          severity: "error",
        });
      }
      if (hasErrors(issues)) {
        for (const issue of issues.filter((item) => item.severity === "error")) increment(rejections, issue.code);
        continue;
      }
      const score = scoreCandidate(archetype, components, balance, flavor, ingredients, issues);
      const confidence = classifyConfidence(score, balance, flavor);
      if (confidence === null) {
        increment(rejections, "SCORE_BELOW_THRESHOLD");
        continue;
      }
      if (confidence === "experimental" && constraints.allowExperimental !== true) {
        increment(rejections, "EXPERIMENTAL_DISABLED");
        continue;
      }
      accepted.push({ archetype, components, balance, flavor, issues, score, confidence });
    }
  }

  if (accepted.length === 0) {
    return {
      ok: false,
      code: "NO_VALID_CANDIDATE",
      message: "No candidate passed all structural, balance, physical, technique, and confidence gates.",
      rejectionReasons: sortedRecord(rejections),
    };
  }

  const ranked = accepted.sort(compareCandidates);
  const bestByArchetype = [...new Set(ranked.map((candidate) => candidate.archetype.id))]
    .map((archetypeId) => ranked.find((candidate) => candidate.archetype.id === archetypeId))
    .filter((candidate): candidate is AcceptedCandidate => candidate !== undefined);
  const chosenArchetype = rootRandom.fork("archetype-selection").weightedPick(
    bestByArchetype,
    (candidate) => 0.5 + Math.max(0, candidate.score.total - REJECTION_SCORE) / 40,
  );
  const topBand = ranked.filter(
    (candidate) => candidate.archetype.id === chosenArchetype.archetype.id
      && candidate.score.total >= chosenArchetype.score.total - 3.5,
  );
  const selected = rootRandom.fork("selection").weightedPick(
    topBand,
    (candidate) => Math.exp((candidate.score.total - (chosenArchetype.score.total - 3.5)) / 2.5),
  );
  return {
    ok: true,
    cocktail: finalizeCocktail(
      selected,
      seed,
      catalog,
      constraints,
      ingredients,
      rootRandom,
      accepted.length,
      evaluatedCandidates - accepted.length,
      sortedRecord(rejections),
    ),
  };
};

export interface ReoptimizationRequest {
  readonly seed: string | number;
  readonly lockedIngredientIds?: readonly IngredientId[];
  readonly modifications?: readonly Modification[];
  readonly allowExperimental?: boolean;
  readonly reservedNames?: readonly string[];
}

/** Rebuilds the complete recipe around locked identities; unlocked quantities and ingredients move together. */
export const reoptimizeCocktail = (
  previous: GeneratedCocktail,
  request: ReoptimizationRequest,
  catalog: DomainCatalog = REFERENCE_CATALOG,
  archetypes: readonly Archetype[] = ARCHETYPES,
): GenerationResult => {
  const previousIds = new Set(previous.components.map((item) => item.ingredientId));
  const locks = (request.lockedIngredientIds ?? []).map((ingredientId): IngredientLock => {
    if (!previousIds.has(ingredientId)) throw new RangeError(`cannot lock ingredient absent from recipe: ${ingredientId}`);
    return { ingredientId };
  });
  return generateCocktail({
    seed: request.seed,
    constraints: {
      archetypeIds: [previous.archetypeId],
      locks,
      modifications: request.modifications,
      allowExperimental: request.allowExperimental,
      reservedNames: request.reservedNames,
    },
  }, catalog, archetypes);
};

export const modifyCocktail = (
  previous: GeneratedCocktail,
  modification: Modification,
  seed: string | number,
  catalog: DomainCatalog = REFERENCE_CATALOG,
  archetypes: readonly Archetype[] = ARCHETYPES,
): GenerationResult => reoptimizeCocktail(previous, {
  seed,
  lockedIngredientIds: previous.components.map((item) => item.ingredientId),
  modifications: [modification],
  allowExperimental: previous.confidence === "experimental",
  reservedNames: [previous.name],
}, catalog, archetypes);

const normalizeConstraints = (input: GeneratorConstraints | undefined): GeneratorConstraints => {
  const unique = <T extends string>(values: readonly T[] | undefined): T[] | undefined =>
    values === undefined ? undefined : [...new Set(values)].sort();
  const lockMap = new Map<IngredientId, IngredientLock>();
  for (const lock of input?.locks ?? []) lockMap.set(lock.ingredientId, lock);
  return {
    archetypeIds: unique(input?.archetypeIds),
    requiredIngredientIds: unique(input?.requiredIngredientIds),
    excludedIngredientIds: unique(input?.excludedIngredientIds),
    availableIngredientIds: unique(input?.availableIngredientIds),
    locks: [...lockMap.values()].sort((a, b) => a.ingredientId.localeCompare(b.ingredientId)),
    ingredientCount: input?.ingredientCount,
    modifications: input?.modifications === undefined ? undefined : [...input.modifications],
    allowExperimental: input?.allowExperimental ?? false,
    reservedNames: input?.reservedNames === undefined ? undefined : [...input.reservedNames],
  };
};

const validateConstraints = (
  constraints: GeneratorConstraints,
  ingredients: ReadonlyMap<IngredientId, Ingredient>,
  archetypes: readonly Archetype[],
): GenerationFailure | null => {
  const required = new Set([...(constraints.requiredIngredientIds ?? []), ...(constraints.locks ?? []).map((item) => item.ingredientId)]);
  const excluded = new Set(constraints.excludedIngredientIds ?? []);
  const available = constraints.availableIngredientIds === undefined ? null : new Set(constraints.availableIngredientIds);
  for (const id of [...required, ...excluded, ...(constraints.availableIngredientIds ?? [])]) {
    if (!ingredients.has(id)) return failure("INVALID_CONSTRAINTS", `Unknown ingredient constraint: ${id}`);
  }
  for (const id of required) {
    if (excluded.has(id)) return failure("INVALID_CONSTRAINTS", `Ingredient ${id} is both required and excluded.`);
    if (available !== null && !available.has(id)) {
      return failure("INVALID_CONSTRAINTS", `Required ingredient ${id} is not in the available inventory.`);
    }
  }
  for (const lock of constraints.locks ?? []) {
    if (lock.lockQuantity === true && (lock.amountMl === undefined || !Number.isFinite(lock.amountMl) || lock.amountMl <= 0)) {
      return failure("INVALID_CONSTRAINTS", `Locked quantity for ${lock.ingredientId} must be positive.`);
    }
  }
  if (constraints.ingredientCount !== undefined && (!Number.isInteger(constraints.ingredientCount) || constraints.ingredientCount <= 0)) {
    return failure("INVALID_CONSTRAINTS", "Ingredient count must be a positive integer.");
  }
  const knownArchetypes = new Set(archetypes.map((item) => item.id));
  for (const id of constraints.archetypeIds ?? []) {
    if (!knownArchetypes.has(id)) return failure("INVALID_CONSTRAINTS", `Unknown archetype: ${id}`);
  }
  return null;
};

const buildIngredientStates = (
  archetype: Archetype,
  constraints: GeneratorConstraints,
  catalog: DomainCatalog,
  ingredientMap: ReadonlyMap<IngredientId, Ingredient>,
  random: SeededRandom,
  limits: GeneratorLimits,
): SearchState[] => {
  const lockById = new Map((constraints.locks ?? []).map((lock) => [lock.ingredientId, lock]));
  const forcedIds = [...new Set([
    ...(constraints.requiredIngredientIds ?? []),
    ...(constraints.locks ?? []).map((item) => item.ingredientId),
  ])].sort();
  if (forcedIds.length > archetype.ingredientCount.max) return [];
  const assignments = assignForcedIngredients(forcedIds, archetype.slots, ingredientMap);
  if (assignments === null) return [];

  const complexityDelta = (constraints.modifications ?? []).reduce((sum, item) =>
    sum + (item === "more-complex" ? 1 : item === "simpler" ? -1 : 0), 0);
  const requestedCount = constraints.ingredientCount
    ?? (archetype.ingredientCount.preferred + complexityDelta);
  let desiredCount = Math.max(
    Math.max(archetype.ingredientCount.min, forcedIds.length),
    Math.min(archetype.ingredientCount.max, requestedCount),
  );
  const requiredSlots = archetype.slots.filter((slot) => slot.required);
  const forcedSlotIds = new Set(assignments.keys());
  const optionalSlots = archetype.slots.filter((slot) => !slot.required);
  const forcedOptionalCount = optionalSlots.filter((slot) => forcedSlotIds.has(slot.id)).length;
  desiredCount = Math.min(
    archetype.ingredientCount.max,
    Math.max(desiredCount, requiredSlots.length + forcedOptionalCount),
  );
  const selectedSlots = [...requiredSlots];
  for (const optional of optionalSlots) {
    if (forcedSlotIds.has(optional.id) || selectedSlots.length < desiredCount) selectedSlots.push(optional);
  }
  if (selectedSlots.length !== desiredCount && forcedIds.length <= desiredCount) return [];

  const initialComponents: SearchComponent[] = [];
  for (const [slotId, ingredientId] of assignments) {
    const slot = archetype.slots.find((item) => item.id === slotId);
    const ingredient = ingredientMap.get(ingredientId);
    if (slot === undefined || ingredient === undefined) return [];
    const lock = lockById.get(ingredientId);
    initialComponents.push({
      ingredientId,
      ingredientName: ingredient.name,
      slotId,
      assignedRole: slot.role,
      amountMl: lock?.lockQuantity === true && lock.amountMl !== undefined ? lock.amountMl : slot.amountMl.target,
      additionStage: slot.additionStage,
      lockedQuantity: lock?.lockQuantity === true,
    });
  }
  let states: SearchState[] = [{ components: initialComponents, heuristic: 0 }];
  const excluded = new Set(constraints.excludedIngredientIds ?? []);
  const available = constraints.availableIngredientIds === undefined ? null : new Set(constraints.availableIngredientIds);
  const edgeMap = compatibilityMap(catalog.compatibility);

  for (const slot of selectedSlots) {
    if (assignments.has(slot.id)) continue;
    const pool = catalog.ingredients
      .filter((candidate) => !excluded.has(candidate.id))
      .filter((candidate) => available === null || available.has(candidate.id))
      .filter((candidate) => slotAccepts(slot, candidate))
      .sort((a, b) => a.id.localeCompare(b.id));
    if (pool.length === 0) return [];
    const orderedPool = random.fork(`pool:${slot.id}`).shuffle(pool).slice(0, limits.maximumPoolPerSlot);
    const expanded: SearchState[] = [];
    for (const state of states) {
      for (const candidate of orderedPool) {
        if (state.components.some((component) => component.ingredientId === candidate.id)) continue;
        const relationshipScore = state.components.reduce((sum, component) => {
          const edge = edgeMap.get([component.ingredientId, candidate.id].sort().join("\u0000"));
          return sum + (edge?.weight ?? 0);
        }, 0);
        if (state.components.some((component) => {
          const edge = edgeMap.get([component.ingredientId, candidate.id].sort().join("\u0000"));
          return edge !== undefined && edge.weight <= -0.8;
        })) continue;
        const roleAffinity = candidate.roleAffinity[slot.role] ?? 0;
        const exploration = random.next() * 0.28;
        expanded.push({
          components: [...state.components, {
            ingredientId: candidate.id,
            ingredientName: candidate.name,
            slotId: slot.id,
            assignedRole: slot.role,
            amountMl: slot.amountMl.target,
            additionStage: slot.additionStage,
            lockedQuantity: false,
          }],
          heuristic: state.heuristic + roleAffinity + relationshipScore * 0.35 + exploration,
        });
      }
    }
    states = expanded.sort((a, b) => b.heuristic - a.heuristic || stateSignature(a).localeCompare(stateSignature(b))).slice(0, limits.beamWidth);
    if (states.length === 0) return [];
  }
  return states;
};

const assignForcedIngredients = (
  ids: readonly IngredientId[],
  slots: readonly ArchetypeSlot[],
  ingredients: ReadonlyMap<IngredientId, Ingredient>,
): ReadonlyMap<string, IngredientId> | null => {
  const search = (index: number, assignments: Map<string, IngredientId>): Map<string, IngredientId> | null => {
    if (index >= ids.length) return assignments;
    const id = ids[index];
    if (id === undefined) return assignments;
    const ingredient = ingredients.get(id);
    if (ingredient === undefined) return null;
    const viableSlots = slots
      .filter((slot) => !assignments.has(slot.id) && slotAccepts(slot, ingredient))
      .sort((a, b) => (ingredient.roleAffinity[b.role] ?? 0) - (ingredient.roleAffinity[a.role] ?? 0));
    for (const slot of viableSlots) {
      const next = new Map(assignments);
      next.set(slot.id, id);
      const result = search(index + 1, next);
      if (result !== null) return result;
    }
    return null;
  };
  return search(0, new Map());
};

const slotAccepts = (slot: ArchetypeSlot, ingredient: Ingredient): boolean =>
  (slot.allowedFamilies === undefined || slot.allowedFamilies.includes(ingredient.family))
  && (ingredient.roleAffinity[slot.role] ?? 0) >= slot.minimumAffinity
  && (slot.requiresCarbonated !== true || ingredient.physical.carbonated === true)
  && !(slot.additionStage === "pre-chill" && ingredient.physical.carbonated === true);

const optimizeQuantities = (
  archetype: Archetype,
  starting: readonly SearchComponent[],
  ingredients: ReadonlyMap<IngredientId, Ingredient>,
  random: SeededRandom,
): SearchComponent[] => {
  let current = starting.map((component) => ({ ...component }));
  for (let pass = 0; pass < 3; pass += 1) {
    for (let componentIndex = 0; componentIndex < current.length; componentIndex += 1) {
      const component = current[componentIndex];
      if (component === undefined || component.lockedQuantity) continue;
      const slot = archetype.slots.find((item) => item.id === component.slotId);
      if (slot === undefined) continue;
      const amounts = quantityGrid(slot);
      const trials = amounts.map((amountMl) => {
        const trial = current.map((item, index) => index === componentIndex ? { ...item, amountMl } : item);
        return { trial, objective: optimizationObjective(archetype, trial, ingredients) };
      });
      const bestValue = Math.max(...trials.map((item) => item.objective));
      const best = trials.filter((item) => Math.abs(item.objective - bestValue) < 1e-9);
      current = random.fork(`pass:${pass}:component:${componentIndex}`).pick(best).trial;
    }
  }
  return current;
};

const quantityGrid = (slot: ArchetypeSlot): number[] => {
  const values: number[] = [];
  for (let value = slot.amountMl.min; value <= slot.amountMl.max + 1e-9; value += slot.amountMl.step) {
    values.push(roundToIncrement(value, slot.amountMl.step));
  }
  return values;
};

const optimizationObjective = (
  archetype: Archetype,
  components: readonly SearchComponent[],
  ingredients: ReadonlyMap<IngredientId, Ingredient>,
): number => {
  const balance = computeBalance(components, ingredients, archetype.defaultTechnique);
  const fits = [
    targetFit(balance.finalVolumeMl, archetype.targets.finalVolumeMl),
    nullableFit(balance.abvPercent, archetype.targets.abvPercent),
    nullableFit(balance.sugarGPerL, archetype.targets.sugarGPerL),
    nullableFit(balance.acidGPerL, archetype.targets.acidGPerL),
    nullableFit(balance.bitterness, archetype.targets.bitterness),
    nullableFit(balance.body, archetype.targets.body),
    nullableFit(balance.aroma, archetype.targets.aroma),
    nullableFit(balance.carbonation, archetype.targets.carbonation),
  ];
  const ratioFit = components.reduce((sum, component) => {
    const slot = archetype.slots.find((item) => item.id === component.slotId);
    if (slot === undefined) return sum;
    const span = Math.max(slot.amountMl.max - slot.amountMl.min, 1);
    return sum + Math.max(0, 1 - Math.abs(component.amountMl - slot.amountMl.target) / span);
  }, 0) / Math.max(1, components.length);
  return fits.reduce((sum, value) => sum + value, 0) / fits.length * 0.78 + ratioFit * 0.22;
};

const nullableFit = (value: number | null, target: TargetRange): number => value === null ? 0.25 : targetFit(value, target);

const applyModifications = (archetype: Archetype, modifications: readonly Modification[]): Archetype => {
  let target = archetype.targets;
  let slots = [...archetype.slots];
  for (const modification of modifications) {
    switch (modification) {
      case "sweeter":
        target = { ...target, sugarGPerL: shiftRange(target.sugarGPerL, 10) };
        slots = shiftSlotTargets(slots, "sweetener", 5);
        break;
      case "drier":
        target = { ...target, sugarGPerL: shiftRange(target.sugarGPerL, -10) };
        slots = shiftSlotTargets(slots, "sweetener", -5);
        break;
      case "stronger":
        target = { ...target, abvPercent: shiftRange(target.abvPercent, 2.5) };
        slots = shiftSlotTargets(slots, "base", 5);
        break;
      case "weaker":
        target = { ...target, abvPercent: shiftRange(target.abvPercent, -2.5), finalVolumeMl: shiftRange(target.finalVolumeMl, 10) };
        slots = shiftSlotTargets(shiftSlotTargets(slots, "base", -5), "lengthener", 10);
        break;
      case "more-acidic":
        target = { ...target, acidGPerL: shiftRange(target.acidGPerL, 1.25) };
        slots = shiftSlotTargets(slots, "acid", 5);
        break;
      case "less-acidic":
        target = { ...target, acidGPerL: shiftRange(target.acidGPerL, -1.25) };
        slots = shiftSlotTargets(slots, "acid", -5);
        break;
      case "more-bitter":
        target = { ...target, bitterness: shiftRange(target.bitterness, 0.12, 0, 1) };
        slots = shiftSlotTargets(slots, "bitter", 5);
        break;
      case "less-bitter":
        target = { ...target, bitterness: shiftRange(target.bitterness, -0.12, 0, 1) };
        slots = shiftSlotTargets(slots, "bitter", -5);
        break;
      case "richer":
        target = { ...target, body: shiftRange(target.body, 0.12, 0, 1) };
        slots = shiftSlotTargets(shiftSlotTargets(slots, "texture", 5), "sweetener", 2.5);
        break;
      case "lighter":
        target = { ...target, body: shiftRange(target.body, -0.12, 0, 1), abvPercent: shiftRange(target.abvPercent, -1.5) };
        slots = shiftSlotTargets(shiftSlotTargets(slots, "texture", -5), "base", -2.5);
        break;
      case "more-aromatic":
        target = { ...target, aroma: shiftRange(target.aroma, 0.12, 0, 1) };
        slots = shiftSlotTargets(slots, "modifier", 2.5);
        break;
      case "more-refreshing":
        target = { ...target, finalVolumeMl: shiftRange(target.finalVolumeMl, 10), abvPercent: shiftRange(target.abvPercent, -1.5) };
        slots = shiftSlotTargets(shiftSlotTargets(slots, "base", -2.5), "lengthener", 10);
        break;
      case "more-complex":
      case "simpler":
        break;
    }
  }
  return { ...archetype, targets: target, slots };
};

const shiftSlotTargets = (
  slots: readonly ArchetypeSlot[],
  role: ArchetypeSlot["role"],
  deltaMl: number,
): ArchetypeSlot[] => slots.map((slot) => {
  if (slot.role !== role) return slot;
  const shifted = Math.max(slot.amountMl.min, Math.min(slot.amountMl.max, slot.amountMl.target + deltaMl));
  return { ...slot, amountMl: { ...slot.amountMl, target: roundToIncrement(shifted, slot.amountMl.step) } };
});

const shiftRange = (
  target: TargetRange,
  delta: number,
  lowerBound = 0,
  upperBound = Number.POSITIVE_INFINITY,
): TargetRange => {
  const shift = (value: number): number => Math.max(lowerBound, Math.min(upperBound, value + delta));
  const values = [shift(target.hardMin), shift(target.idealMin), shift(target.idealMax), shift(target.hardMax)].sort((a, b) => a - b);
  return {
    hardMin: values[0] ?? lowerBound,
    idealMin: values[1] ?? lowerBound,
    idealMax: values[2] ?? lowerBound,
    hardMax: values[3] ?? lowerBound,
  };
};

const finalizeCocktail = (
  selected: AcceptedCandidate,
  seed: string,
  catalog: DomainCatalog,
  constraints: GeneratorConstraints,
  ingredients: ReadonlyMap<IngredientId, Ingredient>,
  random: SeededRandom,
  candidateCount: number,
  rejectedCandidateCount: number,
  rejectionReasons: Readonly<Record<string, number>>,
): GeneratedCocktail => {
  const base = selected.components.find((item) => item.assignedRole === "base");
  const ingredientNames = new Map<string, string>(selected.components.map((item) => [item.ingredientId, item.ingredientName]));
  const dominantFlavors = selected.components
    .flatMap((component) => {
      const item = ingredients.get(component.ingredientId);
      const impact = item === undefined ? 0 : component.amountMl / item.sensoryReferenceDoseMl * (item.flavorIntensity ?? 0);
      return (item?.flavors ?? []).map((flavor) => ({ flavor, impact }));
    })
    .sort((a, b) => b.impact - a.impact || a.flavor.localeCompare(b.flavor))
    .map((item) => item.flavor)
    .filter((flavor, index, all) => all.indexOf(flavor) === index)
    .slice(0, 4);
  const facts = {
    archetypeName: selected.archetype.name,
    technique: selected.archetype.defaultTechnique,
    baseName: base?.ingredientName ?? null,
    dominantFlavors,
    ingredientNames,
    balance: selected.balance,
    flavor: selected.flavor,
    confidence: selected.confidence,
  } as const;
  const reserved = [
    "Negroni",
    "Manhattan",
    "Daiquiri",
    "Martini",
    "Margarita",
    "Old Fashioned",
    ...(constraints.reservedNames ?? []),
  ];
  const name = generateProceduralName(facts, random.fork("name"), reserved);
  const garnish = recommendGarnish({
    archetypeName: facts.archetypeName,
    dominantFlavors: [
      ...facts.dominantFlavors,
      ...selected.components.flatMap((component) => ingredients.get(component.ingredientId)?.flavors ?? []),
    ],
  }, random.fork("garnish"));
  return {
    kind: "generated",
    generatorVersion: GENERATOR_VERSION,
    rngVersion: RNG_VERSION,
    catalogVersion: catalog.version,
    seed,
    name,
    archetypeId: selected.archetype.id,
    archetypeName: selected.archetype.name,
    technique: selected.archetype.defaultTechnique,
    glassware: random.fork("glassware").pick(selected.archetype.service.glassware),
    ice: selected.archetype.service.ice,
    garnish,
    components: selected.components,
    balance: selected.balance,
    score: selected.score,
    confidence: selected.confidence,
    description: generateDescription(facts, random.fork("description")),
    whyThisWorks: generateWhyThisWorks(facts, random.fork("explanation")),
    trace: {
      archetypeId: selected.archetype.id,
      roleAssignments: selected.components.map((item) => ({
        ingredientId: item.ingredientId,
        role: item.assignedRole,
        slotId: item.slotId,
      })),
      flavor: selected.flavor,
      validations: selected.issues,
      candidateCount,
      rejectedCandidateCount,
      rejectionReasons,
      garnish,
    },
  };
};

const compareCandidates = (a: AcceptedCandidate, b: AcceptedCandidate): number =>
  b.score.total - a.score.total
  || a.archetype.id.localeCompare(b.archetype.id)
  || componentSignature(a.components).localeCompare(componentSignature(b.components));

const componentSignature = (components: readonly GeneratedComponent[]): string => components
  .map((item) => `${item.slotId}:${item.ingredientId}:${item.amountMl}`)
  .sort()
  .join("|");

const stateSignature = (state: SearchState): string => componentSignature(state.components);

const increment = (map: Map<string, number>, key: string): void => {
  map.set(key, (map.get(key) ?? 0) + 1);
};

const sortedRecord = (map: ReadonlyMap<string, number>): Readonly<Record<string, number>> =>
  Object.fromEntries([...map.entries()].sort(([a], [b]) => a.localeCompare(b)));

const failure = (code: GenerationFailure["code"], message: string): GenerationFailure => ({
  ok: false,
  code,
  message,
  rejectionReasons: {},
});

const assertEngineInputs = (
  catalog: DomainCatalog,
  archetypes: readonly Archetype[],
  limits: GeneratorLimits,
): void => {
  if (catalog.version.trim() === "") throw new Error("catalog must have a version");
  if (new Set(catalog.ingredients.map((item) => item.id)).size !== catalog.ingredients.length) {
    throw new Error("catalog ingredient IDs must be unique");
  }
  if (archetypes.length === 0) throw new Error("at least one archetype is required");
  if (limits.beamWidth <= 0 || limits.maximumPoolPerSlot <= 0 || limits.maximumEvaluatedCandidates <= 0) {
    throw new RangeError("generator limits must be positive");
  }
  for (const ingredient of catalog.ingredients) {
    if (ingredient.abvPercent !== null && (ingredient.abvPercent < 0 || ingredient.abvPercent > 100)) {
      throw new RangeError(`invalid ABV for ${ingredient.id}`);
    }
  }
  for (const edge of catalog.compatibility) {
    if (edge.weight < -1 || edge.weight > 1) throw new RangeError("compatibility weights must be in [-1, 1]");
  }
};
