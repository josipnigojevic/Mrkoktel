import {
  ARCHETYPES,
  generateCocktail,
  type GeneratedCocktail,
  type GenerationFailure,
} from "../src/domain";

const DEFAULT_COUNT = 1_000;

interface StressReport {
  requested: number;
  generated: number;
  failed: number;
  invariantFailures: readonly string[];
  generationFailures: Readonly<Record<string, number>>;
  rejectionReasons: Readonly<Record<string, number>>;
  archetypes: Readonly<Record<string, number>>;
  ingredients: Readonly<Record<string, number>>;
  pairings: Readonly<Record<string, number>>;
  bases: Readonly<Record<string, number>>;
  ingredientCounts: Readonly<Record<string, number>>;
  abv: Readonly<Record<string, number>>;
  sweetness: Readonly<Record<string, number>>;
  acidity: Readonly<Record<string, number>>;
  bitterness: Readonly<Record<string, number>>;
  confidence: Readonly<Record<string, number>>;
  finalVolume: Readonly<Record<string, number>>;
  duplicateRecipes: number;
  uniqueRecipes: number;
  duplicateNames: number;
  score: { minimum: number | null; mean: number | null; maximum: number | null };
}

const main = (): void => {
  const requested = parseCount(process.argv.slice(2));
  const failures = new Map<string, number>();
  const rejectionReasons = new Map<string, number>();
  const archetypes = new Map<string, number>();
  const ingredients = new Map<string, number>();
  const pairings = new Map<string, number>();
  const bases = new Map<string, number>();
  const ingredientCounts = new Map<string, number>();
  const abv = new Map<string, number>();
  const sweetness = new Map<string, number>();
  const acidity = new Map<string, number>();
  const bitterness = new Map<string, number>();
  const confidence = new Map<string, number>();
  const finalVolume = new Map<string, number>();
  const recipeSignatures = new Map<string, number>();
  const names = new Map<string, number>();
  const invariantFailures: string[] = [];
  const scores: number[] = [];
  let generated = 0;

  for (let index = 0; index < requested; index += 1) {
    const result = generateCocktail({ seed: `stress-v1-${index}`, constraints: { allowExperimental: true } });
    if (!result.ok) {
      increment(failures, result.code);
      collectFailureReasons(rejectionReasons, result);
      continue;
    }
    generated += 1;
    const cocktail = result.cocktail;
    scores.push(cocktail.score.total);
    increment(archetypes, cocktail.archetypeId);
    increment(confidence, cocktail.confidence);
    increment(ingredientCounts, String(cocktail.components.length));
    increment(abv, bucket(cocktail.balance.abvPercent, [5, 10, 15, 20, 30], "%"));
    increment(sweetness, bucket(cocktail.balance.sweetness, [0.2, 0.4, 0.6, 0.8], ""));
    increment(acidity, bucket(cocktail.balance.acidity, [0.2, 0.4, 0.6, 0.8], ""));
    increment(bitterness, bucket(cocktail.balance.bitterness, [0.2, 0.4, 0.6, 0.8], ""));
    increment(finalVolume, bucket(cocktail.balance.finalVolumeMl, [100, 150, 200, 250], "ml"));
    increment(names, cocktail.name);
    increment(recipeSignatures, recipeSignature(cocktail));
    for (const component of cocktail.components) increment(ingredients, component.ingredientId);
    const base = cocktail.components.find((component) => component.assignedRole === "base");
    increment(bases, base?.ingredientId ?? "none");
    for (let left = 0; left < cocktail.components.length; left += 1) {
      for (let right = left + 1; right < cocktail.components.length; right += 1) {
        const a = cocktail.components[left];
        const b = cocktail.components[right];
        if (a === undefined || b === undefined) continue;
        increment(pairings, [a.ingredientId, b.ingredientId].sort().join(" + "));
      }
    }
    invariantFailures.push(...checkInvariants(cocktail, index));
    for (const [code, count] of Object.entries(cocktail.trace.rejectionReasons)) {
      rejectionReasons.set(code, (rejectionReasons.get(code) ?? 0) + count);
    }
  }

  const report: StressReport = {
    requested,
    generated,
    failed: requested - generated,
    invariantFailures,
    generationFailures: sortedRecord(failures),
    rejectionReasons: sortedRecord(rejectionReasons),
    archetypes: sortedRecord(archetypes),
    ingredients: descendingRecord(ingredients),
    pairings: descendingRecord(pairings),
    bases: descendingRecord(bases),
    ingredientCounts: sortedRecord(ingredientCounts),
    abv: sortedRecord(abv),
    sweetness: sortedRecord(sweetness),
    acidity: sortedRecord(acidity),
    bitterness: sortedRecord(bitterness),
    confidence: sortedRecord(confidence),
    finalVolume: sortedRecord(finalVolume),
    duplicateRecipes: duplicateCount(recipeSignatures),
    uniqueRecipes: recipeSignatures.size,
    duplicateNames: duplicateCount(names),
    score: scores.length === 0
      ? { minimum: null, mean: null, maximum: null }
      : {
          minimum: Math.min(...scores),
          mean: Number((scores.reduce((sum, value) => sum + value, 0) / scores.length).toFixed(3)),
          maximum: Math.max(...scores),
        },
  };

  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (report.invariantFailures.length > 0 || report.generated === 0 || report.failed > 0) process.exitCode = 1;
};

const parseCount = (args: readonly string[]): number => {
  const index = args.indexOf("--count");
  if (index === -1) return DEFAULT_COUNT;
  const raw = args[index + 1];
  const parsed = raw === undefined ? Number.NaN : Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 100_000) {
    throw new RangeError("--count must be an integer between 1 and 100000");
  }
  return parsed;
};

const checkInvariants = (cocktail: GeneratedCocktail, index: number): string[] => {
  const failures: string[] = [];
  const prefix = `seed stress-v1-${index}`;
  if (cocktail.components.some((component) => !Number.isFinite(component.amountMl) || component.amountMl <= 0)) {
    failures.push(`${prefix}: non-positive or non-finite component quantity`);
  }
  if (new Set(cocktail.components.map((component) => component.ingredientId)).size !== cocktail.components.length) {
    failures.push(`${prefix}: duplicated ingredient`);
  }
  if (cocktail.balance.finalVolumeMl <= 0 || cocktail.balance.finalVolumeMl > 400) {
    failures.push(`${prefix}: implausible final volume ${cocktail.balance.finalVolumeMl}`);
  }
  if (cocktail.balance.abvPercent === null || cocktail.balance.abvPercent < 0 || cocktail.balance.abvPercent > 60) {
    failures.push(`${prefix}: invalid ABV ${cocktail.balance.abvPercent}`);
  }
  if (cocktail.score.total < 60 || cocktail.score.total > 100) {
    failures.push(`${prefix}: invalid accepted score ${cocktail.score.total}`);
  }
  if (cocktail.trace.validations.some((issue) => issue.severity === "error")) {
    failures.push(`${prefix}: accepted candidate contains an error validation`);
  }
  const known = ARCHETYPES.find((archetype) => archetype.id === cocktail.archetypeId);
  if (known === undefined) failures.push(`${prefix}: unknown archetype`);
  else {
    for (const required of known.slots.filter((slot) => slot.required)) {
      if (!cocktail.components.some((component) => component.slotId === required.id)) {
        failures.push(`${prefix}: missing required slot ${required.id}`);
      }
    }
  }
  return failures;
};

const bucket = (value: number | null, boundaries: readonly number[], suffix: string): string => {
  if (value === null) return "unknown";
  let lower = Number.NEGATIVE_INFINITY;
  for (const upper of boundaries) {
    if (value < upper) return `${Number.isFinite(lower) ? lower : "min"}-${upper}${suffix}`;
    lower = upper;
  }
  return `${lower}+${suffix}`;
};

const recipeSignature = (cocktail: GeneratedCocktail): string => `${cocktail.archetypeId}|${cocktail.components
  .map((component) => `${component.ingredientId}:${component.amountMl}`)
  .sort()
  .join("|")}`;

const collectFailureReasons = (target: Map<string, number>, failure: GenerationFailure): void => {
  for (const [code, count] of Object.entries(failure.rejectionReasons)) {
    target.set(code, (target.get(code) ?? 0) + count);
  }
};

const increment = (map: Map<string, number>, key: string): void => {
  map.set(key, (map.get(key) ?? 0) + 1);
};

const duplicateCount = (map: ReadonlyMap<string, number>): number =>
  [...map.values()].reduce((sum, count) => sum + Math.max(0, count - 1), 0);

const sortedRecord = (map: ReadonlyMap<string, number>): Readonly<Record<string, number>> =>
  Object.fromEntries([...map.entries()].sort(([a], [b]) => a.localeCompare(b)));

const descendingRecord = (map: ReadonlyMap<string, number>): Readonly<Record<string, number>> =>
  Object.fromEntries([...map.entries()].sort(([aKey, a], [bKey, b]) => b - a || aKey.localeCompare(bKey)));

try {
  main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
