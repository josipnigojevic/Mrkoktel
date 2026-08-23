/** Framework-independent cocktail design types. All volume amounts are canonical millilitres. */

export type Brand<T, Name extends string> = T & { readonly __brand: Name };

export type IngredientId = Brand<string, "IngredientId">;
export type ArchetypeId = Brand<string, "ArchetypeId">;

export const asIngredientId = (value: string): IngredientId => value as IngredientId;
export const asArchetypeId = (value: string): ArchetypeId => value as ArchetypeId;

export type IngredientFamily =
  | "spirit"
  | "fortified-wine"
  | "liqueur"
  | "bitter"
  | "juice"
  | "sweetener"
  | "lengthener"
  | "sparkling-wine"
  | "texture"
  | "seasoning";

export type IngredientRole =
  | "base"
  | "acid"
  | "sweetener"
  | "modifier"
  | "bitter"
  | "lengthener"
  | "carbonation"
  | "aromatic"
  | "texture";

export type Technique =
  | "build"
  | "stir"
  | "shake"
  | "shake-and-top"
  | "swizzle"
  | "blend";

export type AdditionStage = "pre-chill" | "post-chill";

export interface IngredientPhysicalProperties {
  readonly dairy?: boolean;
  readonly eggWhite?: boolean;
  readonly wholeEgg?: boolean;
  readonly fat?: boolean;
  readonly particles?: boolean;
  readonly carbonated?: boolean;
}

/**
 * Quantified properties are deliberately nullable. Unknown composition must reduce confidence,
 * never silently contribute zero. ABV is percent v/v (40 means 40%, not 0.40).
 */
export interface Ingredient {
  readonly id: IngredientId;
  readonly name: string;
  readonly family: IngredientFamily;
  readonly roleAffinity: Readonly<Partial<Record<IngredientRole, number>>>;
  readonly abvPercent: number | null;
  readonly sugarGPerMl: number | null;
  readonly titratableAcidGPerMl: number | null;
  readonly saltGPerMl: number | null;
  readonly densityGPerMl: number | null;
  readonly bitterness: number | null;
  readonly body: number | null;
  readonly aroma: number | null;
  readonly flavorIntensity: number | null;
  readonly carbonationVolumes: number | null;
  readonly fatGPerMl: number | null;
  readonly proteinGPerMl: number | null;
  /** Dose at which the normalized sensory properties are expressed. */
  readonly sensoryReferenceDoseMl: number;
  readonly flavors: readonly string[];
  readonly physical: IngredientPhysicalProperties;
}

export interface CompatibilityEdge {
  readonly a: IngredientId;
  readonly b: IngredientId;
  /** A documented heuristic in [-1, 1], not a scientific probability. */
  readonly weight: number;
  readonly confidence: "low" | "medium" | "high";
  readonly type:
    | "complementary"
    | "contrasting"
    | "common-pairing"
    | "unusual-established"
    | "problematic"
    | "context-dependent";
}

export interface DomainCatalog {
  readonly version: string;
  readonly ingredients: readonly Ingredient[];
  readonly compatibility: readonly CompatibilityEdge[];
}

export interface TargetRange {
  readonly hardMin: number;
  readonly idealMin: number;
  readonly idealMax: number;
  readonly hardMax: number;
}

export interface BalanceTargets {
  readonly finalVolumeMl: TargetRange;
  readonly abvPercent: TargetRange;
  readonly sugarGPerL: TargetRange;
  readonly acidGPerL: TargetRange;
  readonly bitterness: TargetRange;
  readonly salinity: TargetRange;
  readonly body: TargetRange;
  readonly aroma: TargetRange;
  readonly carbonation: TargetRange;
}

export interface ArchetypeSlot {
  readonly id: string;
  readonly role: IngredientRole;
  readonly required: boolean;
  readonly allowedFamilies?: readonly IngredientFamily[];
  readonly requiresCarbonated?: boolean;
  readonly minimumAffinity: number;
  readonly amountMl: {
    readonly min: number;
    readonly target: number;
    readonly max: number;
    readonly step: number;
  };
  readonly additionStage: AdditionStage;
}

export interface Archetype {
  readonly id: ArchetypeId;
  readonly name: string;
  readonly description: string;
  readonly version: number;
  readonly slots: readonly ArchetypeSlot[];
  readonly ingredientCount: {
    readonly min: number;
    readonly preferred: number;
    readonly max: number;
  };
  readonly allowedTechniques: readonly Technique[];
  readonly defaultTechnique: Technique;
  readonly targets: BalanceTargets;
  readonly service: {
    readonly glassware: readonly string[];
    readonly ice: "none" | "large-cube" | "cubed" | "crushed";
  };
}

export interface IngredientLock {
  readonly ingredientId: IngredientId;
  /** Quantity is still rebalanced unless this flag and amount are both supplied. */
  readonly lockQuantity?: boolean;
  readonly amountMl?: number;
}

export type Modification =
  | "sweeter"
  | "drier"
  | "stronger"
  | "weaker"
  | "more-acidic"
  | "less-acidic"
  | "more-bitter"
  | "less-bitter"
  | "richer"
  | "lighter"
  | "more-aromatic"
  | "more-refreshing"
  | "more-complex"
  | "simpler";

export interface GeneratorConstraints {
  readonly archetypeIds?: readonly ArchetypeId[];
  readonly requiredIngredientIds?: readonly IngredientId[];
  readonly excludedIngredientIds?: readonly IngredientId[];
  readonly availableIngredientIds?: readonly IngredientId[];
  readonly locks?: readonly IngredientLock[];
  readonly ingredientCount?: number;
  readonly modifications?: readonly Modification[];
  readonly allowExperimental?: boolean;
  readonly reservedNames?: readonly string[];
}

export interface GenerationRequest {
  readonly seed: string | number;
  readonly constraints?: GeneratorConstraints;
}

export interface GeneratedComponent {
  readonly ingredientId: IngredientId;
  readonly ingredientName: string;
  readonly slotId: string;
  readonly assignedRole: IngredientRole;
  readonly amountMl: number;
  readonly additionStage: AdditionStage;
}

export interface BalanceVector {
  readonly preDilutionVolumeMl: number;
  readonly dilutionBaseVolumeMl: number;
  readonly addedWaterMl: number;
  /** addedWaterMl / dilutionBaseVolumeMl. */
  readonly dilutionRatio: number;
  /** addedWaterMl / (preDilutionVolumeMl + addedWaterMl). */
  readonly finalWaterShare: number;
  readonly finalVolumeMl: number;
  readonly ethanolMl: number;
  readonly abvPercent: number | null;
  readonly sugarGPerL: number | null;
  readonly acidGPerL: number | null;
  readonly saltGPerL: number | null;
  readonly bitterness: number | null;
  readonly sweetness: number | null;
  readonly acidity: number | null;
  readonly alcoholHeat: number | null;
  readonly salinity: number | null;
  readonly body: number | null;
  readonly aroma: number | null;
  readonly texture: number | null;
  readonly carbonation: number | null;
  readonly dataCompleteness: number;
  readonly missingProperties: readonly string[];
}

export interface ValidationIssue {
  readonly code: string;
  readonly message: string;
  readonly severity: "error" | "warning";
}

export interface FlavorEvaluation {
  readonly score: number;
  readonly coverage: number;
  readonly strongestPairs: readonly {
    readonly a: IngredientId;
    readonly b: IngredientId;
    readonly weight: number;
  }[];
  readonly conflicts: readonly {
    readonly a: IngredientId;
    readonly b: IngredientId;
    readonly weight: number;
  }[];
  readonly bridges: readonly IngredientId[];
}

export interface ScoreBreakdown {
  readonly archetypeAndRatio: number;
  readonly balance: number;
  readonly flavor: number;
  readonly roleCoverage: number;
  readonly physicalAndTechnique: number;
  readonly focusAndComplexity: number;
  readonly aromaBodyTexture: number;
  readonly servingFormat: number;
  readonly dataConfidence: number;
  readonly total: number;
}

export type Confidence = "high" | "medium" | "experimental";

export interface GenerationTrace {
  readonly archetypeId: ArchetypeId;
  readonly roleAssignments: readonly {
    readonly ingredientId: IngredientId;
    readonly role: IngredientRole;
    readonly slotId: string;
  }[];
  readonly flavor: FlavorEvaluation;
  readonly validations: readonly ValidationIssue[];
  readonly candidateCount: number;
  readonly rejectedCandidateCount: number;
  readonly rejectionReasons: Readonly<Record<string, number>>;
  readonly garnish: GarnishRecommendation | null;
}

export interface GarnishRecommendation {
  readonly name: string;
  readonly rationale: string;
  /** Explicitly distinguishes engine advice from a canonical/source-backed garnish. */
  readonly basis: "procedural-recommendation";
}

export interface GeneratedCocktail {
  readonly kind: "generated";
  readonly generatorVersion: string;
  readonly rngVersion: string;
  readonly catalogVersion: string;
  readonly seed: string;
  readonly name: string;
  readonly archetypeId: ArchetypeId;
  readonly archetypeName: string;
  readonly technique: Technique;
  readonly glassware: string;
  readonly ice: Archetype["service"]["ice"];
  readonly garnish: GarnishRecommendation | null;
  readonly components: readonly GeneratedComponent[];
  readonly balance: BalanceVector;
  readonly score: ScoreBreakdown;
  readonly confidence: Confidence;
  readonly description: string;
  readonly whyThisWorks: string;
  readonly trace: GenerationTrace;
}

export interface GenerationFailure {
  readonly ok: false;
  readonly code: "INVALID_CONSTRAINTS" | "NO_VIABLE_ARCHETYPE" | "NO_VALID_CANDIDATE";
  readonly message: string;
  readonly rejectionReasons: Readonly<Record<string, number>>;
}

export interface GenerationSuccess {
  readonly ok: true;
  readonly cocktail: GeneratedCocktail;
}

export type GenerationResult = GenerationSuccess | GenerationFailure;
