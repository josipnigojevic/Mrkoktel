import { SeededRandom } from "./prng";
import type {
  BalanceVector,
  Confidence,
  FlavorEvaluation,
  GarnishRecommendation,
  Technique,
} from "./types";

export interface ProceduralTextFacts {
  readonly archetypeName: string;
  readonly technique: Technique;
  readonly baseName: string | null;
  readonly dominantFlavors: readonly string[];
  readonly ingredientNames: ReadonlyMap<string, string>;
  readonly balance: BalanceVector;
  readonly flavor: FlavorEvaluation;
  readonly confidence: Confidence;
}

const ATMOSPHERIC_NOUNS = [
  "Lantern",
  "Harbor",
  "Tide",
  "Ember",
  "Orchard",
  "Nocturne",
  "Compass",
  "Garden",
  "Current",
  "Velvet",
  "Beacon",
  "Canopy",
] as const;

const PROFILE_WORDS: Readonly<Record<string, readonly string[]>> = {
  citrus: ["Citrine", "Bright", "Sunlit"],
  lemon: ["Citrine", "Golden", "Bright"],
  lime: ["Verdant", "Green", "Luminous"],
  tropical: ["Island", "Equatorial", "Sunset"],
  pineapple: ["Golden", "Tropical", "Sunlit"],
  herbal: ["Verdant", "Botanical", "Garden"],
  juniper: ["Juniper", "Forest", "Evergreen"],
  floral: ["Blossom", "Petal", "Garden"],
  caramel: ["Burnished", "Amber", "Ember"],
  oak: ["Barrel", "Woodland", "Amber"],
  "baking-spice": ["Spiced", "Ember", "Autumn"],
  ginger: ["Ginger", "Electric", "Ember"],
  bitter: ["Bitter", "Crimson", "Aperitif"],
  "bitter-orange": ["Crimson", "Orange", "Sunset"],
  wine: ["Vineyard", "Cellar", "Vinous"],
};

export const generateProceduralName = (
  facts: ProceduralTextFacts,
  random: SeededRandom,
  reservedNames: readonly string[] = [],
): string => {
  const reserved = new Set(reservedNames.map(normalizeName));
  const descriptors = facts.dominantFlavors.flatMap((flavor) => PROFILE_WORDS[flavor] ?? []);
  const usableDescriptors = descriptors.length > 0 ? [...new Set(descriptors)] : ["Velvet", "Evening", "Quiet"];
  const familyTerm = familyNameTerm(facts.archetypeName);

  for (let attempt = 0; attempt < 16; attempt += 1) {
    const descriptor = random.pick(usableDescriptors);
    const noun = attempt % 3 === 0 ? familyTerm : random.pick(ATMOSPHERIC_NOUNS);
    const candidate = `${descriptor} ${noun}`;
    if (!reserved.has(normalizeName(candidate))) return candidate;
  }
  const suffix = String(random.integer(2, 100)).padStart(2, "0");
  return `${random.pick(usableDescriptors)} ${familyTerm} ${suffix}`;
};

export const generateDescription = (
  facts: ProceduralTextFacts,
  random: SeededRandom,
): string => {
  const family = facts.archetypeName.toLowerCase();
  const profile = facts.dominantFlavors.slice(0, 2).join(" and ") || "focused";
  const strength = strengthWord(facts.balance.abvPercent);
  const base = facts.baseName === null ? "its central ingredients" : facts.baseName;
  const templates = [
    `A ${strength} ${family} built around ${base}, with a ${profile} profile.`,
    `${base} anchors this ${family}; the measured profile leans ${profile} and the drink is ${strength}.`,
    `A ${profile}, ${strength} take on the ${family} structure, prepared by ${techniquePhrase(facts.technique)}.`,
  ];
  return random.pick(templates);
};

export const generateWhyThisWorks = (
  facts: ProceduralTextFacts,
  random: SeededRandom,
): string => {
  const statements: string[] = [];
  const baseStatement = facts.baseName === null
    ? `The recipe satisfies every required role in the ${facts.archetypeName} structure.`
    : `${facts.baseName} fills the base role in a validated ${facts.archetypeName} structure.`;
  statements.push(baseStatement);

  const strongest = facts.flavor.strongestPairs[0];
  if (strongest !== undefined) {
    const left = facts.ingredientNames.get(strongest.a) ?? strongest.a;
    const right = facts.ingredientNames.get(strongest.b) ?? strongest.b;
    statements.push(`${left} and ${right} have a reviewed positive compatibility relationship in the active catalog.`);
  }
  const bridge = facts.flavor.bridges[0];
  if (bridge !== undefined) {
    statements.push(`${facts.ingredientNames.get(bridge) ?? bridge} connects positively with more than one component.`);
  }
  if (facts.balance.sugarGPerL !== null && facts.balance.acidGPerL !== null) {
    statements.push(
      `After estimated dilution, sugar is ${facts.balance.sugarGPerL.toFixed(1)} g/L and titratable acidity is ${facts.balance.acidGPerL.toFixed(1)} g/L, both inside the archetype's accepted range.`,
    );
  }
  if (facts.balance.abvPercent !== null) {
    statements.push(
      `Estimated finished strength is ${facts.balance.abvPercent.toFixed(1)}% ABV using an added-water/pre-chill-volume dilution ratio of ${facts.balance.dilutionRatio.toFixed(2)}.`,
    );
  }
  statements.push(`The ${techniquePhrase(facts.technique)} method passed the engine's physical and serving checks.`);

  const middle = statements.length > 3
    ? random.shuffle(statements.slice(1, -1))
    : statements.slice(1, -1);
  return [statements[0], ...middle, statements.at(-1)].filter((value): value is string => value !== undefined).join(" ");
};

/** A transparent service recommendation, never represented as a sourced canonical garnish. */
export const recommendGarnish = (
  facts: Pick<ProceduralTextFacts, "archetypeName" | "dominantFlavors">,
  random: SeededRandom,
): GarnishRecommendation | null => {
  const flavorSet = new Set(facts.dominantFlavors);
  const recommendation = (() => {
    if (facts.archetypeName === "Flip") {
      return { name: "Freshly grated nutmeg", rationale: "The aromatic spice suits the rich flip service." };
    }
    if (flavorSet.has("lime")) {
      return { name: random.pick(["Lime wheel", "Expressed lime peel"]), rationale: "It echoes a dominant lime component." };
    }
    if (flavorSet.has("lemon")) {
      return { name: random.pick(["Lemon wheel", "Expressed lemon peel"]), rationale: "It echoes a dominant lemon component." };
    }
    if (flavorSet.has("bitter-orange") || flavorSet.has("orange")) {
      return { name: "Expressed orange peel", rationale: "It reinforces the drink's orange-led aromatic profile." };
    }
    if (flavorSet.has("pineapple") || flavorSet.has("tropical")) {
      return { name: "Pineapple leaf", rationale: "It signals the drink's tropical profile without changing its balance." };
    }
    if (flavorSet.has("ginger")) {
      return { name: "Thin ginger slice", rationale: "It signals the dominant ginger aroma." };
    }
    return null;
  })();
  return recommendation === null ? null : { ...recommendation, basis: "procedural-recommendation" as const };
};

const familyNameTerm = (archetypeName: string): string => {
  const normalized = archetypeName.toLowerCase();
  if (normalized.includes("sour")) return "Sour";
  if (normalized.includes("highball")) return "Highball";
  if (normalized.includes("spritz")) return "Spritz";
  if (normalized.includes("flip")) return "Flip";
  if (normalized.includes("collins")) return "Collins";
  return "Cocktail";
};

const strengthWord = (abv: number | null): string => {
  if (abv === null) return "strength-uncertain";
  if (abv < 12) return "light";
  if (abv < 22) return "moderate-strength";
  return "spirit-forward";
};

const techniquePhrase = (technique: Technique): string => technique.replaceAll("-", " ");

const normalizeName = (name: string): string => name.normalize("NFKD").toLocaleLowerCase("en").replace(/[^a-z0-9]+/g, " ").trim();
