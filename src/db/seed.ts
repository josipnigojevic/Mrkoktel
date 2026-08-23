import path from "node:path";
import { pathToFileURL } from "node:url";

import { and, eq, inArray, ne, notInArray, sql, type AnyColumn } from "drizzle-orm";

import { loadSeedKnowledge } from "../data";
import type { SeedIngredient } from "../data";
import { normalizeName, sha256, slugify, stableJson } from "../importers/common";
import { createDatabase } from "./client";
import {
  allergens,
  citations,
  cocktailFamilies,
  cocktailFormulations,
  cocktails,
  datasetVersions,
  flavorRelationships,
  flavorRelationshipEvidence,
  formulationComponents,
  formulationGarnishes,
  formulationSteps,
  garnishes,
  glassware,
  iceStyles,
  ingredientAliases,
  ingredientAllergens,
  ingredientCategories,
  ingredientRoles,
  ingredientTags,
  ingredients,
  preparationComponents,
  preparationSteps,
  preparations,
  roles,
  sources,
  substitutionAdjustments,
  substitutions,
  tags,
  techniques,
} from "./schema";

export const SEED_FORMULATION_VERSION_LABEL = "reviewed seed reference";
const SEED_ADVISORY_LOCK_KEY = "202608230001";

const coreAllergens = [
  ["egg", "Egg"],
  ["milk", "Milk"],
  ["tree-nuts", "Tree nuts"],
  ["peanuts", "Peanuts"],
  ["sulfites", "Sulfites"],
] as const;

export interface SeedReport {
  datasetVersion: string;
  sources: number;
  ingredients: number;
  roles: number;
  relationships: number;
  substitutions: number;
  preparations: number;
  cocktailFamilies: number;
  formulations: number;
}

export interface SeedOwnedFormulationVersion {
  id: string;
  cocktailId: string;
  sourceId: string | null;
  sourceLocator: string | null;
  versionLabel: string;
  fingerprint: string;
  status: "draft" | "review" | "published" | "superseded";
  updatedAt: Date;
}

export interface SeedFormulationScope {
  cocktailId: string;
  sourceId: string;
  sourceLocator: string;
}

/** Locale-independent ordering for database identifiers and other normalized ASCII keys. */
export function compareStableText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/**
 * Projects only quantities for which the seed has a compatible value and unit.
 *
 * Sugar is stored in columns with the same units as the seed. The seed has no
 * instrument Brix, pH, defined bitterness-scale, or dynamic-viscosity values in
 * mPa·s; those remain null rather than being guessed from sugar, acidity, or
 * sensory-role heuristics.
 */
export function ingredientQuantitativeProjection(ingredient: SeedIngredient): {
  sugarGPer100Ml: string | null;
  sugarGPer100G: string | null;
  brix: null;
  ph: null;
  bitterness: null;
  viscosityMpaS: null;
} {
  return {
    sugarGPer100Ml: numericNullable(ingredient.composition.sugarGPer100Ml?.typical),
    sugarGPer100G: numericNullable(ingredient.composition.sugarGPer100G?.typical),
    brix: null,
    ph: null,
    bitterness: null,
    viscosityMpaS: null,
  };
}

/** Seed values may fill an unknown scalar, but never replace later curated data. */
export function preserveCuratedScalar<T>(existing: T | null | undefined, seedValue: T | null | undefined): T | null | undefined {
  return existing ?? seedValue;
}

export function planSeedFormulationVersion(
  versions: readonly SeedOwnedFormulationVersion[],
  currentFingerprint: string,
  scope: SeedFormulationScope,
): { existingVersionId: string | undefined; supersedesId: string | undefined; formerCurrentIds: string[] } {
  const scopedVersions = versions.filter(
    ({ cocktailId, versionLabel }) =>
      cocktailId === scope.cocktailId && versionLabel === SEED_FORMULATION_VERSION_LABEL,
  );
  const existingVersion = scopedVersions.find(
    ({ fingerprint, sourceId, sourceLocator }) =>
      fingerprint === currentFingerprint && sourceId === scope.sourceId && sourceLocator === scope.sourceLocator,
  );
  const formerCurrent = scopedVersions
    .filter(({ id, status }) => id !== existingVersion?.id && status !== "superseded")
    .toSorted((left, right) => {
      const newestFirst = right.updatedAt.getTime() - left.updatedAt.getTime();
      return newestFirst === 0 ? compareStableText(left.id, right.id) : newestFirst;
    });
  return {
    existingVersionId: existingVersion?.id,
    supersedesId: existingVersion ? undefined : formerCurrent[0]?.id,
    formerCurrentIds: formerCurrent.map(({ id }) => id),
  };
}

export async function seedDatabase(options: { databaseUrl?: string; seedDirectory?: string } = {}): Promise<SeedReport> {
  const seed = await loadSeedKnowledge(options.seedDirectory);
  const connection = createDatabase(options.databaseUrl);
  try {
    return await connection.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(${SEED_ADVISORY_LOCK_KEY}::bigint)`);

      const manifestSha256 = sha256(stableJson(seed.manifest));
      await tx
        .insert(datasetVersions)
        .values({ version: seed.manifest.datasetVersion, manifestSha256, manifest: { ...seed.manifest } })
        .onConflictDoUpdate({
          target: datasetVersions.version,
          set: { manifestSha256, manifest: { ...seed.manifest }, updatedAt: new Date() },
        });

      const sourceIds = new Map<string, string>();
      const sourceCitationIds = new Map<string, string>();
      for (const source of seed.sources.sources) {
        const canonicalUrl = source.url ?? `urn:mrkoktel:seed-source:${source.id}`;
        const [row] = await tx
          .insert(sources)
          .values({
            kind: source.url ? "website" : "manual",
            name: source.title,
            canonicalUrl,
            publisher: source.publisher,
            licenseNote: source.note,
            metadata: { seedId: source.id, sourceType: source.type, accessedDate: source.accessedDate },
          })
          .onConflictDoUpdate({
            target: sources.canonicalUrl,
            set: {
              name: source.title,
              publisher: source.publisher,
              licenseNote: source.note,
              metadata: { seedId: source.id, sourceType: source.type, accessedDate: source.accessedDate },
              updatedAt: new Date(),
            },
          })
          .returning({ id: sources.id });
        if (!row) throw new Error(`Unable to seed source ${source.id}`);
        sourceIds.set(source.id, row.id);

        const citationLocator = canonicalUrl;
        const [existingCitation] = await tx
          .select({ id: citations.id })
          .from(citations)
          .where(and(eq(citations.sourceId, row.id), eq(citations.locator, citationLocator)))
          .orderBy(citations.createdAt)
          .limit(1);
        const accessedAt = source.accessedDate ? new Date(`${source.accessedDate}T00:00:00.000Z`) : undefined;
        const [citation] = existingCitation
          ? await tx
              .update(citations)
              .set({ label: source.title, accessedAt, updatedAt: new Date() })
              .where(eq(citations.id, existingCitation.id))
              .returning({ id: citations.id })
          : await tx
              .insert(citations)
              .values({
                sourceId: row.id,
                locator: citationLocator,
                label: source.title,
                accessedAt,
              })
              .returning({ id: citations.id });
        if (!citation) throw new Error(`Unable to seed citation ${source.id}`);
        sourceCitationIds.set(source.id, citation.id);
      }
      const seedOwnedSourceRows = await tx
        .select({ id: sources.id })
        .from(sources)
        .where(sql`${sources.metadata} ? 'seedId'`);
      const seedOwnedSourceDbIds = seedOwnedSourceRows.map(({ id }) => id);

      const categoryIds = new Map<string, string>();
      const ingredientFamilies = [...new Set(seed.ingredients.ingredients.map((ingredient) => ingredient.family))];
      for (const [index, family] of ingredientFamilies.entries()) {
        const [row] = await tx
          .insert(ingredientCategories)
          .values({ slug: family, name: titleCase(family), description: `Seed ingredient family ${index + 1}.` })
          .onConflictDoUpdate({ target: ingredientCategories.slug, set: { name: titleCase(family), updatedAt: new Date() } })
          .returning({ id: ingredientCategories.id });
        if (!row) throw new Error(`Unable to seed ingredient category ${family}`);
        categoryIds.set(family, row.id);
      }

      const roleNames = [...new Set(seed.ingredients.ingredients.flatMap((ingredient) => ingredient.roleContributions.map((role) => role.role)))];
      const roleIds = new Map<string, string>();
      for (const role of roleNames) {
        const [row] = await tx
          .insert(roles)
          .values({ slug: role, name: titleCase(role) })
          .onConflictDoUpdate({ target: roles.slug, set: { name: titleCase(role), updatedAt: new Date() } })
          .returning({ id: roles.id });
        if (!row) throw new Error(`Unable to seed role ${role}`);
        roleIds.set(role, row.id);
      }

      const techniqueIds = new Map<string, string>();
      for (const technique of seed.service.techniques) {
        const [row] = await tx
          .insert(techniques)
          .values({
            slug: technique.id,
            name: technique.name,
            description: technique.description,
            dilutionMin: numeric(technique.defaultDilutionRatio?.min),
            dilutionMax: numeric(technique.defaultDilutionRatio?.max),
          })
          .onConflictDoUpdate({
            target: techniques.slug,
            set: {
              name: technique.name,
              description: technique.description,
              dilutionMin: numeric(technique.defaultDilutionRatio?.min),
              dilutionMax: numeric(technique.defaultDilutionRatio?.max),
              updatedAt: new Date(),
            },
          })
          .returning({ id: techniques.id });
        if (!row) throw new Error(`Unable to seed technique ${technique.id}`);
        techniqueIds.set(technique.id, row.id);
      }

      const glasswareIds = new Map<string, string>();
      for (const glass of seed.service.glassware) {
        const [row] = await tx
          .insert(glassware)
          .values({ slug: glass.id, name: glass.name, capacityMl: numeric(glass.nominalCapacityMl) })
          .onConflictDoUpdate({
            target: glassware.slug,
            set: { name: glass.name, capacityMl: numeric(glass.nominalCapacityMl), updatedAt: new Date() },
          })
          .returning({ id: glassware.id });
        if (!row) throw new Error(`Unable to seed glassware ${glass.id}`);
        glasswareIds.set(glass.id, row.id);
      }

      const iceIds = new Map<string, string>();
      for (const ice of seed.service.ice) {
        const [row] = await tx
          .insert(iceStyles)
          .values({ slug: ice.id, name: ice.name, description: `${ice.serviceDilution}: ${ice.notes}` })
          .onConflictDoUpdate({
            target: iceStyles.slug,
            set: { name: ice.name, description: `${ice.serviceDilution}: ${ice.notes}`, updatedAt: new Date() },
          })
          .returning({ id: iceStyles.id });
        if (!row) throw new Error(`Unable to seed ice style ${ice.id}`);
        iceIds.set(ice.id, row.id);
      }

      const allergenIds = new Map<string, string>();
      for (const [slug, name] of coreAllergens) {
        const [row] = await tx
          .insert(allergens)
          .values({ slug, name })
          .onConflictDoUpdate({ target: allergens.slug, set: { name, updatedAt: new Date() } })
          .returning({ id: allergens.id });
        if (row) allergenIds.set(slug, row.id);
      }

      const ingredientIds = new Map<string, string>();
      for (const ingredient of seed.ingredients.ingredients) {
        const composition = ingredient.composition;
        const quantitative = ingredientQuantitativeProjection(ingredient);
        const measurements = {
          abvMin: numericNullable(composition.abvPercent?.min),
          abvMax: numericNullable(composition.abvPercent?.max),
          densityGPerMl: numericNullable(composition.densityGPerMl?.typical),
          ...quantitative,
          titratableAcidityGPerL: numericNullable(composition.titratableAcidityGPerL?.typical),
          salinityGPerL: numericNullable(composition.saltGPerL?.typical),
          carbonationVolumes: numericNullable(composition.carbonationVolumes?.typical),
          fatGPer100Ml: numericNullable(composition.fatGPer100Ml?.typical),
          proteinGPer100Ml: numericNullable(composition.proteinGPer100Ml?.typical),
          bodyScore: numericNullable(ingredient.roleContributions.find((role) => role.role === "texture")?.intensity),
          aromaScore: numericNullable(ingredient.roleContributions.find((role) => role.role === "aromatic")?.intensity),
        };
        const [row] = await tx
          .insert(ingredients)
          .values({
            slug: ingredient.id,
            name: ingredient.name,
            normalizedName: normalizeName(ingredient.name),
            categoryId: categoryIds.get(ingredient.family),
            ...measurements,
            storageNote: ingredient.dataNote,
            dietary: { ...ingredient.physical },
            confidence: composition.abvPercent?.confidence ?? "medium",
            status: "approved",
          })
          .onConflictDoUpdate({
            target: ingredients.slug,
            set: {
              name: ingredient.name,
              normalizedName: normalizeName(ingredient.name),
              categoryId: categoryIds.get(ingredient.family),
              abvMin: fillMissingNumeric(ingredients.abvMin, measurements.abvMin),
              abvMax: fillMissingNumeric(ingredients.abvMax, measurements.abvMax),
              densityGPerMl: fillMissingNumeric(ingredients.densityGPerMl, measurements.densityGPerMl),
              sugarGPer100Ml: fillMissingNumeric(ingredients.sugarGPer100Ml, measurements.sugarGPer100Ml),
              sugarGPer100G: fillMissingNumeric(ingredients.sugarGPer100G, measurements.sugarGPer100G),
              brix: fillMissingNumeric(ingredients.brix, measurements.brix),
              titratableAcidityGPerL: fillMissingNumeric(
                ingredients.titratableAcidityGPerL,
                measurements.titratableAcidityGPerL,
              ),
              ph: fillMissingNumeric(ingredients.ph, measurements.ph),
              bitterness: fillMissingNumeric(ingredients.bitterness, measurements.bitterness),
              salinityGPerL: fillMissingNumeric(ingredients.salinityGPerL, measurements.salinityGPerL),
              viscosityMpaS: fillMissingNumeric(ingredients.viscosityMpaS, measurements.viscosityMpaS),
              carbonationVolumes: fillMissingNumeric(ingredients.carbonationVolumes, measurements.carbonationVolumes),
              fatGPer100Ml: fillMissingNumeric(ingredients.fatGPer100Ml, measurements.fatGPer100Ml),
              proteinGPer100Ml: fillMissingNumeric(ingredients.proteinGPer100Ml, measurements.proteinGPer100Ml),
              bodyScore: fillMissingNumeric(ingredients.bodyScore, measurements.bodyScore),
              aromaScore: fillMissingNumeric(ingredients.aromaScore, measurements.aromaScore),
              storageNote: ingredient.dataNote,
              dietary: { ...ingredient.physical },
              confidence: composition.abvPercent?.confidence ?? "medium",
              status: "approved",
              updatedAt: new Date(),
            },
          })
          .returning({ id: ingredients.id });
        if (!row) throw new Error(`Unable to seed ingredient ${ingredient.id}`);
        ingredientIds.set(ingredient.id, row.id);
        await tx
          .insert(ingredientAliases)
          .values({
            ingredientId: row.id,
            alias: ingredient.name,
            normalizedAlias: normalizeName(ingredient.name),
            sourceId: sourceIds.get(ingredient.sourceIds[0]!),
          })
          .onConflictDoUpdate({
            target: ingredientAliases.normalizedAlias,
            set: { ingredientId: row.id, alias: ingredient.name, updatedAt: new Date() },
            setWhere: inArray(ingredientAliases.sourceId, seedOwnedSourceDbIds),
          });
      }

      for (const ingredient of seed.ingredients.ingredients) {
        const ingredientId = ingredientIds.get(ingredient.id)!;
        const desiredRoleIds = ingredient.roleContributions
          .map(({ role }) => roleIds.get(role))
          .filter((roleId): roleId is string => Boolean(roleId));
        await tx
          .delete(ingredientRoles)
          .where(
            desiredRoleIds.length === 0
              ? and(
                  eq(ingredientRoles.ingredientId, ingredientId),
                  inArray(ingredientRoles.sourceId, seedOwnedSourceDbIds),
                )
              : and(
                  eq(ingredientRoles.ingredientId, ingredientId),
                  inArray(ingredientRoles.sourceId, seedOwnedSourceDbIds),
                  notInArray(ingredientRoles.roleId, desiredRoleIds),
                ),
          );
        for (const contribution of ingredient.roleContributions) {
          const roleId = roleIds.get(contribution.role);
          if (!roleId) continue;
          await tx
            .insert(ingredientRoles)
            .values({
              ingredientId,
              roleId,
              weight: numeric(contribution.intensity)!,
              confidence: "high",
              sourceId: sourceIds.get(ingredient.sourceIds[0]!),
            })
            .onConflictDoUpdate({
              target: [ingredientRoles.ingredientId, ingredientRoles.roleId],
              set: {
                weight: numeric(contribution.intensity)!,
                confidence: "high",
                sourceId: sourceIds.get(ingredient.sourceIds[0]!),
              },
              setWhere: inArray(ingredientRoles.sourceId, seedOwnedSourceDbIds),
            });
        }
        const allergenSlugs = [...new Set([
          ingredient.physical.containsEgg ? "egg" : undefined,
          ingredient.physical.containsDairy ? "milk" : undefined,
          ingredient.id.includes("orgeat") || ingredient.id.includes("almond") ? "tree-nuts" : undefined,
        ].filter((value): value is string => Boolean(value)))];
        for (const allergenSlug of allergenSlugs) {
          const allergenId = allergenIds.get(allergenSlug);
          if (allergenId) {
            await tx
              .insert(ingredientAllergens)
              .values({ ingredientId, allergenId, mayContain: false, note: null })
              .onConflictDoNothing();
          }
        }
        const desiredTagIds: string[] = [];
        for (const descriptor of new Set(ingredient.sensoryDescriptors)) {
          const [tag] = await tx
            .insert(tags)
            .values({ slug: descriptor, name: titleCase(descriptor) })
            .onConflictDoUpdate({ target: tags.slug, set: { name: titleCase(descriptor), updatedAt: new Date() } })
            .returning({ id: tags.id });
          if (tag) desiredTagIds.push(tag.id);
        }
        for (const tagId of desiredTagIds) {
          await tx.insert(ingredientTags).values({ ingredientId, tagId }).onConflictDoNothing();
        }
      }

      for (const relationship of seed.relationships.relationships) {
        const endpoints = [ingredientIds.get(relationship.ingredientAId), ingredientIds.get(relationship.ingredientBId)];
        if (!endpoints[0] || !endpoints[1]) throw new Error(`Unknown relationship endpoint ${relationship.id}`);
        const [ingredientAId, ingredientBId] = (endpoints as [string, string]).sort(compareStableText);
        const type = relationship.relationship.replace(/-/g, "_") as
          | "common_pairing"
          | "complementary"
          | "contrasting"
          | "context_dependent"
          | "problematic";
        const [relationshipRow] = await tx
          .insert(flavorRelationships)
          .values({
            ingredientAId,
            ingredientBId,
            type,
            weight: numeric(relationship.weight)!,
            context: [relationship.evidence, ...relationship.conditions].join(" "),
            confidence: relationship.confidence,
            subjective: false,
            status: "approved",
          })
          .onConflictDoUpdate({
            target: [flavorRelationships.ingredientAId, flavorRelationships.ingredientBId, flavorRelationships.type],
            set: {
              weight: numeric(relationship.weight)!,
              context: [relationship.evidence, ...relationship.conditions].join(" "),
              confidence: relationship.confidence,
              status: "approved",
              updatedAt: new Date(),
            },
          })
          .returning({ id: flavorRelationships.id });
        if (!relationshipRow) throw new Error(`Unable to seed relationship ${relationship.id}`);

        const desiredCitationIds = relationship.sourceIds.map((sourceId) => {
          const citationId = sourceCitationIds.get(sourceId);
          if (!citationId) throw new Error(`Unknown relationship source ${sourceId}`);
          return citationId;
        });
        const allSeedCitationIds = [...sourceCitationIds.values()];
        if (allSeedCitationIds.length > 0) {
          await tx
            .delete(flavorRelationshipEvidence)
            .where(
              and(
                eq(flavorRelationshipEvidence.relationshipId, relationshipRow.id),
                inArray(flavorRelationshipEvidence.citationId, allSeedCitationIds),
                notInArray(flavorRelationshipEvidence.citationId, desiredCitationIds),
              ),
            );
        }
        for (const citationId of desiredCitationIds) {
          await tx
            .insert(flavorRelationshipEvidence)
            .values({
              relationshipId: relationshipRow.id,
              citationId,
              note: relationship.evidence,
            })
            .onConflictDoUpdate({
              target: [flavorRelationshipEvidence.relationshipId, flavorRelationshipEvidence.citationId],
              set: { note: relationship.evidence, updatedAt: new Date() },
            });
        }
      }

      const substitutionIds = new Map<string, string>();
      for (const substitution of seed.substitutions.substitutions) {
        const ingredientId = ingredientIds.get(substitution.sourceIngredientId);
        const substituteIngredientId = ingredientIds.get(substitution.replacementIngredientId);
        if (!ingredientId || !substituteIngredientId) throw new Error(`Unknown substitution endpoint ${substitution.id}`);
        const context = `${substitution.kind}:${substitution.direction}`;
        const substitutionSourceId = sourceIds.get(substitution.sourceIds[0]!);
        if (!substitutionSourceId) throw new Error(`Unknown substitution source ${substitution.sourceIds[0]}`);
        const [row] = await tx
          .insert(substitutions)
          .values({
            ingredientId,
            substituteIngredientId,
            context,
            ratio: numeric(substitution.quantityFactor.typical)!,
            directionNote: [substitution.note, ...substitution.constraints].join(" "),
            confidence: substitution.confidence,
            status: "approved",
            sourceId: substitutionSourceId,
          })
          .onConflictDoUpdate({
            target: [substitutions.ingredientId, substitutions.substituteIngredientId, substitutions.context],
            set: {
              ratio: numeric(substitution.quantityFactor.typical)!,
              directionNote: [substitution.note, ...substitution.constraints].join(" "),
              confidence: substitution.confidence,
              status: "approved",
              sourceId: substitutionSourceId,
              updatedAt: new Date(),
            },
            setWhere: inArray(substitutions.sourceId, seedOwnedSourceDbIds),
          })
          .returning({ id: substitutions.id });
        if (!row) {
          throw new Error(`Seed substitution ownership collision for ${substitution.id}`);
        }
        substitutionIds.set(substitution.id, row.id);
        await tx.delete(substitutionAdjustments).where(eq(substitutionAdjustments.substitutionId, row.id));
        for (const adjustment of substitution.adjustments) {
          await tx
            .insert(substitutionAdjustments)
            .values({
              substitutionId: row.id,
              metric: adjustment.dimension,
              instruction: `${adjustment.direction}: ${adjustment.note}`,
            })
            .onConflictDoUpdate({
              target: [substitutionAdjustments.substitutionId, substitutionAdjustments.metric],
              set: { instruction: `${adjustment.direction}: ${adjustment.note}`, updatedAt: new Date() },
            });
        }
      }

      const preparationIds = new Map<string, string>();
      for (const preparation of seed.preparations.preparations) {
        const preparationSourceId = sourceIds.get(preparation.sourceIds[0]!);
        if (!preparationSourceId) throw new Error(`Unknown preparation source ${preparation.sourceIds[0]}`);
        const [row] = await tx
          .insert(preparations)
          .values({
            slug: preparation.id,
            name: preparation.name,
            outputIngredientId: ingredientIds.get(preparation.outputIngredientId),
            yieldAmount: numeric(preparation.expectedYield?.value),
            yieldUnit: preparation.expectedYield?.unit,
            storageNote: `${preparation.storage.mode}: ${preparation.storage.note}`,
            sourceId: preparationSourceId,
            status: "approved",
          })
          .onConflictDoUpdate({
            target: preparations.slug,
            set: {
              name: preparation.name,
              outputIngredientId: ingredientIds.get(preparation.outputIngredientId),
              yieldAmount: numeric(preparation.expectedYield?.value),
              yieldUnit: preparation.expectedYield?.unit,
              storageNote: `${preparation.storage.mode}: ${preparation.storage.note}`,
              sourceId: preparationSourceId,
              status: "approved",
              updatedAt: new Date(),
            },
            setWhere: inArray(preparations.sourceId, seedOwnedSourceDbIds),
          })
          .returning({ id: preparations.id });
        if (!row) {
          throw new Error(`Seed preparation ownership collision for ${preparation.id}`);
        }
        preparationIds.set(preparation.id, row.id);
      }
      for (const preparation of seed.preparations.preparations) {
        const preparationId = preparationIds.get(preparation.id);
        if (!preparationId) continue;
        for (const [index, input] of preparation.inputs.entries()) {
          await tx
            .insert(preparationComponents)
            .values({
              preparationId,
              ordinal: index + 1,
              ingredientId: input.ingredientId ? ingredientIds.get(input.ingredientId) : undefined,
              ingredientRaw: input.label,
              amount: numeric(input.amount.value),
              unit: input.amount.unit,
            })
            .onConflictDoUpdate({
              target: [preparationComponents.preparationId, preparationComponents.ordinal],
              set: {
                ingredientId: input.ingredientId ? ingredientIds.get(input.ingredientId) : undefined,
                ingredientRaw: input.label,
                amount: numeric(input.amount.value),
                unit: input.amount.unit,
              },
            });
        }
        for (const [index, instruction] of preparation.methodSteps.entries()) {
          await tx
            .insert(preparationSteps)
            .values({ preparationId, ordinal: index + 1, instruction })
            .onConflictDoUpdate({
              target: [preparationSteps.preparationId, preparationSteps.ordinal],
              set: { instruction },
            });
        }
      }

      const familyIds = new Map<string, string>();
      const familySlugs = [...new Set(seed.cocktails.formulations.map((formulation) => formulation.archetype))];
      for (const family of familySlugs) {
        const [row] = await tx
          .insert(cocktailFamilies)
          .values({ slug: family, name: titleCase(family) })
          .onConflictDoUpdate({ target: cocktailFamilies.slug, set: { name: titleCase(family), updatedAt: new Date() } })
          .returning({ id: cocktailFamilies.id });
        if (!row) throw new Error(`Unable to seed cocktail family ${family}`);
        familyIds.set(family, row.id);
      }

      const activeSeedFormulationIds: string[] = [];
      for (const formulation of seed.cocktails.formulations) {
        const normalizedName = normalizeName(formulation.name);
        const cocktailSlug = slugify(formulation.name);
        const [cocktail] = await tx
          .insert(cocktails)
          .values({ slug: cocktailSlug, name: formulation.name, normalizedName })
          .onConflictDoUpdate({ target: cocktails.normalizedName, set: { name: formulation.name, updatedAt: new Date() } })
          .returning({ id: cocktails.id });
        if (!cocktail) throw new Error(`Unable to seed cocktail ${formulation.id}`);
        const sourceId = sourceIds.get(formulation.sourceIds[0]!);
        const source = seed.sources.sources.find((item) => item.id === formulation.sourceIds[0]);
        if (!sourceId || !source) throw new Error(`Unknown formulation source ${formulation.sourceIds[0]}`);
        const sourceLocator = source.url ?? `urn:mrkoktel:seed-formulation:${formulation.id}`;
        const fingerprint = sha256(stableJson(formulation));
        const seedOwnedVersions = await tx
          .select({
            id: cocktailFormulations.id,
            cocktailId: cocktailFormulations.cocktailId,
            sourceId: cocktailFormulations.sourceId,
            sourceLocator: cocktailFormulations.sourceLocator,
            versionLabel: cocktailFormulations.versionLabel,
            fingerprint: cocktailFormulations.fingerprint,
            status: cocktailFormulations.status,
            updatedAt: cocktailFormulations.updatedAt,
          })
          .from(cocktailFormulations)
          .where(
            and(
              eq(cocktailFormulations.cocktailId, cocktail.id),
              eq(cocktailFormulations.versionLabel, SEED_FORMULATION_VERSION_LABEL),
            ),
          );
        const versionPlan = planSeedFormulationVersion(seedOwnedVersions, fingerprint, {
          cocktailId: cocktail.id,
          sourceId,
          sourceLocator,
        });
        const [formulationRow] = await tx
          .insert(cocktailFormulations)
          .values({
            cocktailId: cocktail.id,
            sourceId,
            sourceLocator,
            familyId: familyIds.get(formulation.archetype),
            versionLabel: SEED_FORMULATION_VERSION_LABEL,
            fingerprint,
            status: "published",
            methodRaw: formulation.methodSteps.join("\n\n"),
            garnishRaw: formulation.garnish,
            notesRaw: formulation.editorialNote,
            techniqueId: techniqueIds.get(formulation.techniqueIds[0]!),
            glasswareId: glasswareIds.get(formulation.glasswareId),
            iceStyleId: iceIds.get(formulation.iceId),
            confidence: "high",
            reviewStatus: "approved",
            supersedesId: versionPlan.supersedesId,
          })
          .onConflictDoUpdate({
            target: [cocktailFormulations.sourceId, cocktailFormulations.sourceLocator, cocktailFormulations.fingerprint],
            set: {
              familyId: familyIds.get(formulation.archetype),
              methodRaw: formulation.methodSteps.join("\n\n"),
              garnishRaw: formulation.garnish,
              notesRaw: formulation.editorialNote,
              status: "published",
              reviewStatus: "approved",
              ...(versionPlan.existingVersionId ? {} : { supersedesId: versionPlan.supersedesId }),
              updatedAt: new Date(),
            },
            setWhere: and(
              eq(cocktailFormulations.cocktailId, cocktail.id),
              eq(cocktailFormulations.versionLabel, SEED_FORMULATION_VERSION_LABEL),
            ),
          })
          .returning({ id: cocktailFormulations.id });
        if (!formulationRow) {
          throw new Error(
            `Seed formulation ownership collision for ${formulation.id}; the source/locator/fingerprint key belongs to a non-seed formulation`,
          );
        }
        activeSeedFormulationIds.push(formulationRow.id);
        if (versionPlan.formerCurrentIds.length > 0) {
          await tx
            .update(cocktailFormulations)
            .set({ status: "superseded", updatedAt: new Date() })
            .where(inArray(cocktailFormulations.id, versionPlan.formerCurrentIds));
        }

        await tx.delete(formulationComponents).where(eq(formulationComponents.formulationId, formulationRow.id));
        await tx.delete(formulationSteps).where(eq(formulationSteps.formulationId, formulationRow.id));
        await tx.delete(formulationGarnishes).where(eq(formulationGarnishes.formulationId, formulationRow.id));

        for (const [index, component] of formulation.components.entries()) {
          const ingredient = seed.ingredients.ingredients.find((item) => item.id === component.ingredientId);
          await tx
            .insert(formulationComponents)
            .values({
              formulationId: formulationRow.id,
              ordinal: index + 1,
              ingredientId: ingredientIds.get(component.ingredientId),
              ingredientRaw: ingredient?.name ?? component.ingredientId,
              ingredientNormalized: ingredient ? normalizeName(ingredient.name) : normalizeName(component.ingredientId),
              quantityKind: "exact",
              quantityMin: numeric(component.amount.value),
              quantityMax: numeric(component.amount.value),
              unitRaw: component.amount.unit,
              unitNormalized: component.amount.unit,
              amountMl: component.amount.unit === "ml" ? numeric(component.amount.value) : undefined,
              optional: component.optional,
              preparationNote: component.note,
              sourceLineRaw: `${component.amount.value} ${component.amount.unit} ${ingredient?.name ?? component.ingredientId}`,
              reviewStatus: "approved",
            })
            .onConflictDoUpdate({
              target: [formulationComponents.formulationId, formulationComponents.ordinal],
              set: {
                ingredientId: ingredientIds.get(component.ingredientId),
                ingredientRaw: ingredient?.name ?? component.ingredientId,
                quantityMin: numeric(component.amount.value),
                quantityMax: numeric(component.amount.value),
                unitRaw: component.amount.unit,
                unitNormalized: component.amount.unit,
                amountMl: component.amount.unit === "ml" ? numeric(component.amount.value) : undefined,
                optional: component.optional,
                preparationNote: component.note,
                reviewStatus: "approved",
                updatedAt: new Date(),
              },
            });
        }
        for (const [index, instruction] of formulation.methodSteps.entries()) {
          await tx
            .insert(formulationSteps)
            .values({ formulationId: formulationRow.id, ordinal: index + 1, instruction })
            .onConflictDoUpdate({
              target: [formulationSteps.formulationId, formulationSteps.ordinal],
              set: { instruction, updatedAt: new Date() },
            });
        }
        if (formulation.garnish) {
          const garnishSlug = `seed-${sha256(formulation.garnish).slice(0, 16)}`;
          const [garnish] = await tx
            .insert(garnishes)
            .values({ slug: garnishSlug, name: formulation.garnish })
            .onConflictDoUpdate({ target: garnishes.slug, set: { name: formulation.garnish, updatedAt: new Date() } })
            .returning({ id: garnishes.id });
          await tx
            .insert(formulationGarnishes)
            .values({ formulationId: formulationRow.id, ordinal: 1, garnishId: garnish?.id, garnishRaw: formulation.garnish })
            .onConflictDoUpdate({
              target: [formulationGarnishes.formulationId, formulationGarnishes.ordinal],
              set: { garnishId: garnish?.id, garnishRaw: formulation.garnish, updatedAt: new Date() },
            });
        }
      }

      await tx
        .update(cocktailFormulations)
        .set({ status: "superseded", updatedAt: new Date() })
        .where(
          activeSeedFormulationIds.length === 0
            ? and(
                eq(cocktailFormulations.versionLabel, SEED_FORMULATION_VERSION_LABEL),
                ne(cocktailFormulations.status, "superseded"),
              )
            : and(
                eq(cocktailFormulations.versionLabel, SEED_FORMULATION_VERSION_LABEL),
                ne(cocktailFormulations.status, "superseded"),
                notInArray(cocktailFormulations.id, activeSeedFormulationIds),
              ),
        );

      return {
        datasetVersion: seed.manifest.datasetVersion,
        sources: sourceIds.size,
        ingredients: ingredientIds.size,
        roles: roleIds.size,
        relationships: seed.relationships.relationships.length,
        substitutions: substitutionIds.size,
        preparations: preparationIds.size,
        cocktailFamilies: familyIds.size,
        formulations: activeSeedFormulationIds.length,
      };
    });
  } finally {
    await connection.close();
  }
}

function numeric(value: number | null | undefined): string | undefined {
  return value === null || value === undefined ? undefined : String(value);
}

function numericNullable(value: number | null | undefined): string | null {
  return value === null || value === undefined ? null : String(value);
}

function fillMissingNumeric(column: AnyColumn, seedValue: string | null | undefined) {
  return seedValue === null || seedValue === undefined
    ? sql`${column}`
    : sql`coalesce(${column}, ${seedValue})`;
}

function titleCase(value: string): string {
  return value
    .split("-")
    .map((part) => `${part.charAt(0).toLocaleUpperCase("en")}${part.slice(1)}`)
    .join(" ");
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  seedDatabase()
    .then((report) => process.stdout.write(`${JSON.stringify(report, null, 2)}\n`))
    .catch((error: unknown) => {
      process.stderr.write(`Seed failed: ${error instanceof Error ? error.message : String(error)}\n`);
      process.exitCode = 1;
    });
}
