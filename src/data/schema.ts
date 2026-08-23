import { z } from "zod";

const IDENTIFIER_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const IdentifierSchema = z.string().regex(IDENTIFIER_PATTERN);
export const SchemaVersionSchema = z.literal("1.0.0");
export const ConfidenceSchema = z.enum(["low", "medium", "high"]);
export const EvidenceBasisSchema = z.enum([
  "measured",
  "manufacturer-specification",
  "regulatory-definition",
  "standards-definition",
  "canonical-formulation",
  "category-range",
  "sensory-heuristic",
  "derived-calculation",
]);

export const QuantitativeRangeSchema = z
  .object({
    min: z.number().finite().nonnegative(),
    typical: z.number().finite().nonnegative(),
    max: z.number().finite().nonnegative(),
    confidence: ConfidenceSchema,
    basis: EvidenceBasisSchema,
    sourceIds: z.array(IdentifierSchema).min(1),
    note: z.string().min(1).nullable(),
  })
  .strict()
  .superRefine((range, context) => {
    if (range.min > range.typical || range.typical > range.max) {
      context.addIssue({
        code: "custom",
        message: "Expected min <= typical <= max",
      });
    }
  });

export const SourceSchema = z
  .object({
    id: IdentifierSchema,
    title: z.string().min(1),
    publisher: z.string().min(1),
    type: z.enum([
      "official-canonical-recipe",
      "regulatory-guidance",
      "standards-definition",
      "academic-research",
      "university-guidance",
      "expert-experiment",
      "dataset-methodology",
    ]),
    url: z.url().nullable(),
    accessedDate: z.iso.date().nullable(),
    note: z.string().min(1).nullable(),
  })
  .strict();

export const IngredientRoleSchema = z.enum([
  "base",
  "modifier",
  "acid",
  "sweetener",
  "bitter",
  "lengthener",
  "carbonation",
  "aromatic",
  "texture",
  "saline",
  "dilution",
]);

export const IngredientFamilySchema = z.enum([
  "spirit",
  "fortified-wine",
  "sparkling-wine",
  "liqueur",
  "bitter",
  "juice",
  "sweetener",
  "lengthener",
  "seasoning",
  "texture",
  "herb",
]);

export const RoleContributionSchema = z
  .object({
    role: IngredientRoleSchema,
    intensity: z.number().finite().min(0).max(1),
    rationale: z.string().min(1),
  })
  .strict();

const IngredientCompositionSchema = z
  .object({
    abvPercent: QuantitativeRangeSchema.nullable(),
    sugarGPer100Ml: QuantitativeRangeSchema.nullable(),
    sugarGPer100G: QuantitativeRangeSchema.nullable(),
    titratableAcidityGPerL: QuantitativeRangeSchema.nullable(),
    saltGPerL: QuantitativeRangeSchema.nullable(),
    densityGPerMl: QuantitativeRangeSchema.nullable(),
    carbonationVolumes: QuantitativeRangeSchema.nullable(),
    fatGPer100Ml: QuantitativeRangeSchema.nullable(),
    proteinGPer100Ml: QuantitativeRangeSchema.nullable(),
  })
  .strict();

const IngredientPhysicalSchema = z
  .object({
    containsDairy: z.boolean(),
    containsEgg: z.boolean(),
    fatBearing: z.boolean(),
    particulate: z.boolean(),
    carbonated: z.boolean(),
    perishable: z.boolean(),
  })
  .strict();

export const IngredientSchema = z
  .object({
    id: IdentifierSchema,
    name: z.string().min(1),
    family: IngredientFamilySchema,
    description: z.string().min(1),
    roleContributions: z.array(RoleContributionSchema).min(1),
    composition: IngredientCompositionSchema,
    sensoryDescriptors: z.array(IdentifierSchema).min(1),
    physical: IngredientPhysicalSchema,
    defaultMeasureUnit: z.enum(["ml", "g", "dash", "drop", "piece"]),
    preparationId: IdentifierSchema.nullable(),
    sourceIds: z.array(IdentifierSchema).min(1),
    dataNote: z.string().min(1).nullable(),
  })
  .strict()
  .superRefine((ingredient, context) => {
    const roles = new Set(ingredient.roleContributions.map(({ role }) => role));
    if (roles.size !== ingredient.roleContributions.length) {
      context.addIssue({ code: "custom", message: "Ingredient roles must be unique" });
    }
  });

export const FlavorRelationshipSchema = z
  .object({
    id: IdentifierSchema,
    ingredientAId: IdentifierSchema,
    ingredientBId: IdentifierSchema,
    relationship: z.enum([
      "common-pairing",
      "complementary",
      "contrasting",
      "context-dependent",
      "problematic",
    ]),
    weight: z.number().finite().min(-1).max(1),
    confidence: ConfidenceSchema,
    status: z.literal("approved"),
    evidence: z.string().min(1),
    conditions: z.array(z.string().min(1)),
    sourceIds: z.array(IdentifierSchema).min(1),
  })
  .strict()
  .refine((relationship) => relationship.ingredientAId !== relationship.ingredientBId, {
    message: "A relationship cannot point to the same ingredient twice",
  });

export const SubstitutionSchema = z
  .object({
    id: IdentifierSchema,
    sourceIngredientId: IdentifierSchema,
    replacementIngredientId: IdentifierSchema,
    direction: z.enum(["one-way", "two-way"]),
    kind: z.enum(["close", "conditional", "functional"]),
    confidence: ConfidenceSchema,
    quantityFactor: z
      .object({
        min: z.number().positive(),
        typical: z.number().positive(),
        max: z.number().positive(),
        basis: z.enum(["volume", "mass", "sugar-equivalent", "acid-equivalent", "sensory-dose"]),
      })
      .strict()
      .superRefine((factor, context) => {
        if (factor.min > factor.typical || factor.typical > factor.max) {
          context.addIssue({ code: "custom", message: "Expected min <= typical <= max" });
        }
      }),
    roleCoverage: z.array(IngredientRoleSchema).min(1),
    adjustments: z
      .array(
        z
          .object({
            dimension: z.enum([
              "sweetness",
              "acidity",
              "bitterness",
              "alcohol",
              "aroma",
              "body",
              "carbonation",
              "dilution",
            ]),
            direction: z.enum(["increase", "decrease", "recheck", "none"]),
            note: z.string().min(1),
          })
          .strict(),
      )
      .min(1),
    constraints: z.array(z.string().min(1)),
    sourceIds: z.array(IdentifierSchema).min(1),
    note: z.string().min(1),
  })
  .strict()
  .refine((substitution) => substitution.sourceIngredientId !== substitution.replacementIngredientId, {
    message: "A substitution must use two different ingredients",
  });

export const MeasureUnitSchema = z.enum([
  "ml",
  "g",
  "dash",
  "drop",
  "piece",
  "barspoon",
  "pinch",
  "splash",
]);

export const AmountSchema = z
  .object({
    value: z.number().finite().positive(),
    unit: MeasureUnitSchema,
  })
  .strict();

export const FormulationComponentSchema = z
  .object({
    ingredientId: IdentifierSchema,
    amount: AmountSchema,
    optional: z.boolean(),
    stage: z.enum(["pre-chill", "during-chill", "post-chill", "garnish"]),
    note: z.string().min(1).nullable(),
  })
  .strict();

export const CocktailFormulationSchema = z
  .object({
    id: IdentifierSchema,
    name: z.string().min(1),
    archetype: z.enum([
      "sour",
      "daisy",
      "old-fashioned",
      "aromatized-wine",
      "bitter-aperitif",
      "collins",
      "fizz",
      "highball",
      "spritz",
      "sparkling-sour",
      "tropical",
      "equal-parts",
    ]),
    components: z.array(FormulationComponentSchema).min(2).max(12),
    techniqueIds: z.array(IdentifierSchema).min(1),
    methodSteps: z.array(z.string().min(1)).min(1),
    glasswareId: IdentifierSchema,
    iceId: IdentifierSchema,
    garnish: z.string().min(1).nullable(),
    sourceIds: z.array(IdentifierSchema).min(1),
    sourceStatus: z.literal("canonical-reference"),
    editorialNote: z.string().min(1).nullable(),
  })
  .strict();

export const PreparationInputSchema = z
  .object({
    ingredientId: IdentifierSchema.nullable(),
    label: z.string().min(1),
    amount: AmountSchema,
  })
  .strict();

export const PreparationSchema = z
  .object({
    id: IdentifierSchema,
    name: z.string().min(1),
    outputIngredientId: IdentifierSchema,
    inputs: z.array(PreparationInputSchema).min(2),
    expectedYield: AmountSchema.nullable(),
    methodSteps: z.array(z.string().min(1)).min(1),
    controlPoints: z.array(z.string().min(1)).min(1),
    storage: z
      .object({
        mode: z.enum(["ambient", "refrigerated", "frozen"]),
        validatedShelfLifeHours: z.number().int().positive().nullable(),
        note: z.string().min(1),
      })
      .strict(),
    sourceIds: z.array(IdentifierSchema).min(1),
  })
  .strict();

export const TechniqueSchema = z
  .object({
    id: IdentifierSchema,
    name: z.string().min(1),
    description: z.string().min(1),
    aeration: z.number().finite().min(0).max(1),
    defaultDilutionRatio: z
      .object({ min: z.number().nonnegative(), max: z.number().nonnegative() })
      .strict()
      .nullable(),
    suitableFor: z.array(z.string().min(1)).min(1),
    unsuitableFor: z.array(z.string().min(1)),
    steps: z.array(z.string().min(1)).min(1),
    sourceIds: z.array(IdentifierSchema).min(1),
  })
  .strict()
  .superRefine((technique, context) => {
    if (
      technique.defaultDilutionRatio &&
      technique.defaultDilutionRatio.min > technique.defaultDilutionRatio.max
    ) {
      context.addIssue({ code: "custom", message: "Dilution minimum exceeds maximum" });
    }
  });

export const GlasswareSchema = z
  .object({
    id: IdentifierSchema,
    name: z.string().min(1),
    nominalCapacityMl: z.number().positive().nullable(),
    servedUp: z.boolean(),
    suitableIceIds: z.array(IdentifierSchema),
    notes: z.string().min(1),
  })
  .strict();

export const IceSchema = z
  .object({
    id: IdentifierSchema,
    name: z.string().min(1),
    serviceDilution: z.enum(["none", "slow", "moderate", "fast"]),
    notes: z.string().min(1),
  })
  .strict();

export const ManifestDocumentSchema = z
  .object({
    schemaVersion: SchemaVersionSchema,
    datasetVersion: z.string().min(1),
    description: z.string().min(1),
    quantitativePolicy: z.string().min(1),
    unknownValuePolicy: z.literal("null-not-zero"),
  })
  .strict();

export const SourcesDocumentSchema = z
  .object({ schemaVersion: SchemaVersionSchema, sources: z.array(SourceSchema).min(1) })
  .strict();
export const IngredientsDocumentSchema = z
  .object({ schemaVersion: SchemaVersionSchema, ingredients: z.array(IngredientSchema).min(35) })
  .strict();
export const RelationshipsDocumentSchema = z
  .object({
    schemaVersion: SchemaVersionSchema,
    relationships: z.array(FlavorRelationshipSchema).min(1),
  })
  .strict();
export const SubstitutionsDocumentSchema = z
  .object({ schemaVersion: SchemaVersionSchema, substitutions: z.array(SubstitutionSchema).min(1) })
  .strict();
export const CocktailsDocumentSchema = z
  .object({
    schemaVersion: SchemaVersionSchema,
    formulations: z.array(CocktailFormulationSchema).min(15),
  })
  .strict();
export const PreparationsDocumentSchema = z
  .object({ schemaVersion: SchemaVersionSchema, preparations: z.array(PreparationSchema).min(1) })
  .strict();
export const ServiceDocumentSchema = z
  .object({
    schemaVersion: SchemaVersionSchema,
    techniques: z.array(TechniqueSchema).min(1),
    glassware: z.array(GlasswareSchema).min(1),
    ice: z.array(IceSchema).min(1),
  })
  .strict();

export const SeedKnowledgeSchema = z
  .object({
    manifest: ManifestDocumentSchema,
    sources: SourcesDocumentSchema,
    ingredients: IngredientsDocumentSchema,
    relationships: RelationshipsDocumentSchema,
    substitutions: SubstitutionsDocumentSchema,
    cocktails: CocktailsDocumentSchema,
    preparations: PreparationsDocumentSchema,
    service: ServiceDocumentSchema,
  })
  .strict()
  .superRefine((bundle, context) => {
    const sourceIds = new Set(bundle.sources.sources.map(({ id }) => id));
    const ingredientIds = new Set(bundle.ingredients.ingredients.map(({ id }) => id));
    const preparationIds = new Set(bundle.preparations.preparations.map(({ id }) => id));
    const techniqueIds = new Set(bundle.service.techniques.map(({ id }) => id));
    const glasswareIds = new Set(bundle.service.glassware.map(({ id }) => id));
    const iceIds = new Set(bundle.service.ice.map(({ id }) => id));

    const checkUnique = (values: readonly string[], path: (string | number)[]) => {
      const seen = new Set<string>();
      values.forEach((value, index) => {
        if (seen.has(value)) {
          context.addIssue({ code: "custom", path: [...path, index, "id"], message: `Duplicate id: ${value}` });
        }
        seen.add(value);
      });
    };
    const checkSources = (ids: readonly string[], path: (string | number)[]) => {
      ids.forEach((id, index) => {
        if (!sourceIds.has(id)) {
          context.addIssue({ code: "custom", path: [...path, index], message: `Unknown source id: ${id}` });
        }
      });
    };
    const checkIngredient = (id: string, path: (string | number)[]) => {
      if (!ingredientIds.has(id)) {
        context.addIssue({ code: "custom", path, message: `Unknown ingredient id: ${id}` });
      }
    };

    checkUnique(bundle.sources.sources.map(({ id }) => id), ["sources", "sources"]);
    checkUnique(bundle.ingredients.ingredients.map(({ id }) => id), ["ingredients", "ingredients"]);
    checkUnique(bundle.relationships.relationships.map(({ id }) => id), ["relationships", "relationships"]);
    checkUnique(bundle.substitutions.substitutions.map(({ id }) => id), ["substitutions", "substitutions"]);
    checkUnique(bundle.cocktails.formulations.map(({ id }) => id), ["cocktails", "formulations"]);
    checkUnique(bundle.preparations.preparations.map(({ id }) => id), ["preparations", "preparations"]);
    checkUnique(bundle.service.techniques.map(({ id }) => id), ["service", "techniques"]);
    checkUnique(bundle.service.glassware.map(({ id }) => id), ["service", "glassware"]);
    checkUnique(bundle.service.ice.map(({ id }) => id), ["service", "ice"]);

    bundle.ingredients.ingredients.forEach((ingredient, index) => {
      checkSources(ingredient.sourceIds, ["ingredients", "ingredients", index, "sourceIds"]);
      if (ingredient.preparationId && !preparationIds.has(ingredient.preparationId)) {
        context.addIssue({
          code: "custom",
          path: ["ingredients", "ingredients", index, "preparationId"],
          message: `Unknown preparation id: ${ingredient.preparationId}`,
        });
      }
      Object.values(ingredient.composition).forEach((range) => {
        if (range) checkSources(range.sourceIds, ["ingredients", "ingredients", index, "composition"]);
      });
    });

    const relationshipPairs = new Set<string>();
    bundle.relationships.relationships.forEach((relationship, index) => {
      checkIngredient(relationship.ingredientAId, ["relationships", "relationships", index, "ingredientAId"]);
      checkIngredient(relationship.ingredientBId, ["relationships", "relationships", index, "ingredientBId"]);
      checkSources(relationship.sourceIds, ["relationships", "relationships", index, "sourceIds"]);
      const pair = [relationship.ingredientAId, relationship.ingredientBId].sort().join(":");
      if (relationshipPairs.has(pair)) {
        context.addIssue({ code: "custom", path: ["relationships", "relationships", index], message: `Duplicate relationship pair: ${pair}` });
      }
      relationshipPairs.add(pair);
    });

    bundle.substitutions.substitutions.forEach((substitution, index) => {
      checkIngredient(substitution.sourceIngredientId, ["substitutions", "substitutions", index, "sourceIngredientId"]);
      checkIngredient(substitution.replacementIngredientId, ["substitutions", "substitutions", index, "replacementIngredientId"]);
      checkSources(substitution.sourceIds, ["substitutions", "substitutions", index, "sourceIds"]);
    });

    bundle.cocktails.formulations.forEach((formulation, index) => {
      formulation.components.forEach((component, componentIndex) => {
        checkIngredient(component.ingredientId, ["cocktails", "formulations", index, "components", componentIndex, "ingredientId"]);
      });
      formulation.techniqueIds.forEach((id, techniqueIndex) => {
        if (!techniqueIds.has(id)) {
          context.addIssue({ code: "custom", path: ["cocktails", "formulations", index, "techniqueIds", techniqueIndex], message: `Unknown technique id: ${id}` });
        }
      });
      if (!glasswareIds.has(formulation.glasswareId)) {
        context.addIssue({ code: "custom", path: ["cocktails", "formulations", index, "glasswareId"], message: `Unknown glassware id: ${formulation.glasswareId}` });
      }
      if (!iceIds.has(formulation.iceId)) {
        context.addIssue({ code: "custom", path: ["cocktails", "formulations", index, "iceId"], message: `Unknown ice id: ${formulation.iceId}` });
      }
      checkSources(formulation.sourceIds, ["cocktails", "formulations", index, "sourceIds"]);
    });

    bundle.preparations.preparations.forEach((preparation, index) => {
      checkIngredient(preparation.outputIngredientId, ["preparations", "preparations", index, "outputIngredientId"]);
      preparation.inputs.forEach((input, inputIndex) => {
        if (input.ingredientId) {
          checkIngredient(input.ingredientId, ["preparations", "preparations", index, "inputs", inputIndex, "ingredientId"]);
        }
      });
      checkSources(preparation.sourceIds, ["preparations", "preparations", index, "sourceIds"]);
    });

    bundle.service.techniques.forEach((technique, index) => {
      checkSources(technique.sourceIds, ["service", "techniques", index, "sourceIds"]);
    });
    bundle.service.glassware.forEach((glass, index) => {
      glass.suitableIceIds.forEach((id, iceIndex) => {
        if (!iceIds.has(id)) {
          context.addIssue({ code: "custom", path: ["service", "glassware", index, "suitableIceIds", iceIndex], message: `Unknown ice id: ${id}` });
        }
      });
    });
  });

export type SeedKnowledge = z.infer<typeof SeedKnowledgeSchema>;
export type SeedIngredient = z.infer<typeof IngredientSchema>;
export type SeedCocktailFormulation = z.infer<typeof CocktailFormulationSchema>;
export type SeedFlavorRelationship = z.infer<typeof FlavorRelationshipSchema>;
export type SeedSubstitution = z.infer<typeof SubstitutionSchema>;
