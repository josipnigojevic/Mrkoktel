import type {
  CompatibilityEdge,
  FlavorEvaluation,
  GeneratedComponent,
  Ingredient,
  IngredientId,
} from "./types";

const pairKey = (a: IngredientId, b: IngredientId): string => [a, b].sort().join("\u0000");

export const compatibilityMap = (
  edges: readonly CompatibilityEdge[],
): ReadonlyMap<string, CompatibilityEdge> => {
  const result = new Map<string, CompatibilityEdge>();
  for (const edge of edges) result.set(pairKey(edge.a, edge.b), edge);
  return result;
};

export const evaluateFlavorCompatibility = (
  components: readonly GeneratedComponent[],
  ingredients: ReadonlyMap<IngredientId, Ingredient>,
  edges: readonly CompatibilityEdge[],
): FlavorEvaluation => {
  const edgeMap = compatibilityMap(edges);
  let weightedTotal = 0;
  let totalPairWeight = 0;
  let coveredPairWeight = 0;
  const strongestPairs: { a: IngredientId; b: IngredientId; weight: number }[] = [];
  const conflicts: { a: IngredientId; b: IngredientId; weight: number }[] = [];

  for (let leftIndex = 0; leftIndex < components.length; leftIndex += 1) {
    const left = components[leftIndex];
    if (left === undefined) continue;
    const leftIngredient = ingredients.get(left.ingredientId);
    if (leftIngredient === undefined) continue;
    for (let rightIndex = leftIndex + 1; rightIndex < components.length; rightIndex += 1) {
      const right = components[rightIndex];
      if (right === undefined) continue;
      const rightIngredient = ingredients.get(right.ingredientId);
      if (rightIngredient === undefined) continue;
      const doseImportance = Math.sqrt(
        Math.min(1.5, left.amountMl / leftIngredient.sensoryReferenceDoseMl)
        * Math.min(1.5, right.amountMl / rightIngredient.sensoryReferenceDoseMl),
      );
      totalPairWeight += doseImportance;
      const explicit = edgeMap.get(pairKey(left.ingredientId, right.ingredientId));
      if (explicit !== undefined) {
        const evidenceFactor = explicit.confidence === "high" ? 1 : explicit.confidence === "medium" ? 0.75 : 0.5;
        weightedTotal += explicit.weight * doseImportance * evidenceFactor;
        coveredPairWeight += doseImportance * evidenceFactor;
        if (explicit.weight >= 0.45) {
          strongestPairs.push({ a: left.ingredientId, b: right.ingredientId, weight: explicit.weight });
        } else if (explicit.weight <= -0.55) {
          conflicts.push({ a: left.ingredientId, b: right.ingredientId, weight: explicit.weight });
        }
        continue;
      }

      const sharedFlavors = leftIngredient.flavors.filter((flavor) => rightIngredient.flavors.includes(flavor));
      if (sharedFlavors.length > 0) {
        const inferred = Math.min(0.22, sharedFlavors.length * 0.08);
        weightedTotal += inferred * doseImportance;
        coveredPairWeight += doseImportance * 0.25;
      }
    }
  }

  const bridges = components
    .filter((candidate) => {
      let positiveConnections = 0;
      for (const other of components) {
        if (other.ingredientId === candidate.ingredientId) continue;
        const relationship = edgeMap.get(pairKey(candidate.ingredientId, other.ingredientId));
        if (relationship !== undefined && relationship.weight >= 0.55) positiveConnections += 1;
      }
      return positiveConnections >= 2;
    })
    .map((component) => component.ingredientId);

  const rawMean = totalPairWeight === 0 ? 0 : weightedTotal / totalPairWeight;
  return {
    score: Math.max(0, Math.min(1, 0.5 + rawMean * 0.5)),
    coverage: totalPairWeight === 0 ? 1 : Math.max(0, Math.min(1, coveredPairWeight / totalPairWeight)),
    strongestPairs: strongestPairs.sort((a, b) => b.weight - a.weight).slice(0, 4),
    conflicts: conflicts.sort((a, b) => a.weight - b.weight),
    bridges: [...new Set(bridges)].sort(),
  };
};
