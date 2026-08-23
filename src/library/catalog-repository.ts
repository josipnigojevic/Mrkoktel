import "server-only";

import { asc, desc, eq, inArray } from "drizzle-orm";
import { cache } from "react";
import { cocktails as fallbackCocktails, type CatalogCocktail, type FlavorProfile } from "@/content/catalog";
import { createDatabase } from "@/db/client";
import {
  cocktailFormulations,
  cocktails,
  formulationComponents,
  formulationSteps,
  glassware,
  iceStyles,
  ingredients,
  sources,
  techniques,
} from "@/db/schema";

const unknownProfile: FlavorProfile = {
  sweetness: null,
  acidity: null,
  bitterness: null,
  strength: null,
  body: null,
  aroma: null,
};

const categoryLabel = (category: typeof cocktailFormulations.$inferSelect.sourceCategory): CatalogCocktail["ibaCategory"] => {
  if (category === "the_unforgettables") return "The Unforgettables";
  if (category === "contemporary_classics") return "Contemporary Classics";
  if (category === "new_era") return "New Era";
  return "Other";
};

function quantityDisplay(component: {
  quantityKind: typeof formulationComponents.$inferSelect.quantityKind;
  quantityMin: string | null;
  quantityMax: string | null;
  unitRaw: string | null;
}) {
  if (component.quantityKind === "top_up") return "Top up";
  if (component.quantityKind === "to_taste") return "To taste";
  if (component.quantityKind === "unspecified") return "Amount not specified";
  const range = component.quantityMin === null
    ? ""
    : component.quantityMax !== null && component.quantityMax !== component.quantityMin
      ? `${component.quantityMin}–${component.quantityMax}`
      : component.quantityMin;
  return `${range} ${component.unitRaw ?? ""}`.trim() || "Amount unresolved";
}

type FormulationSelectionCandidate = {
  formulationId: string;
  slug: string;
  status: typeof cocktailFormulations.$inferSelect.status;
  updatedAt: Date;
  createdAt: Date;
};

function comesBeforeForCurrentSelection(
  candidate: FormulationSelectionCandidate,
  current: FormulationSelectionCandidate,
) {
  const updatedDifference = candidate.updatedAt.getTime() - current.updatedAt.getTime();
  if (updatedDifference !== 0) return updatedDifference > 0;

  const createdDifference = candidate.createdAt.getTime() - current.createdAt.getTime();
  if (createdDifference !== 0) return createdDifference > 0;

  return candidate.formulationId < current.formulationId;
}

/** Selects the newest published formulation for every cocktail with a stable UUID tie-break. */
export function selectNewestPublishedFormulations<T extends FormulationSelectionCandidate>(rows: readonly T[]): T[] {
  const selected = new Map<string, T>();
  for (const row of rows) {
    if (row.status !== "published") continue;
    const current = selected.get(row.slug);
    if (!current || comesBeforeForCurrentSelection(row, current)) selected.set(row.slug, row);
  }
  return [...selected.values()];
}

/**
 * Loads one current reference formulation per cocktail without N+1 queries. When PostgreSQL is
 * deliberately optional (local static build), the small reviewed snapshot remains available.
 */
const loadCocktailLibrary = async (): Promise<CatalogCocktail[]> => {
  if (!process.env.DATABASE_URL) return fallbackCocktails;
  const connection = createDatabase();
  try {
    const formulationRows = await connection.db
      .select({
        formulationId: cocktailFormulations.id,
        status: cocktailFormulations.status,
        createdAt: cocktailFormulations.createdAt,
        updatedAt: cocktailFormulations.updatedAt,
        slug: cocktails.slug,
        name: cocktails.name,
        summary: cocktails.summary,
        category: cocktailFormulations.sourceCategory,
        methodRaw: cocktailFormulations.methodRaw,
        garnishRaw: cocktailFormulations.garnishRaw,
        sourceLocator: cocktailFormulations.sourceLocator,
        estimatedAbv: cocktailFormulations.estimatedAbv,
        estimatedFinalVolumeMl: cocktailFormulations.estimatedFinalVolumeMl,
        technique: techniques.name,
        glass: glassware.name,
        ice: iceStyles.name,
        sourceName: sources.name,
        sourceUrl: sources.canonicalUrl,
      })
      .from(cocktailFormulations)
      .innerJoin(cocktails, eq(cocktailFormulations.cocktailId, cocktails.id))
      .leftJoin(techniques, eq(cocktailFormulations.techniqueId, techniques.id))
      .leftJoin(glassware, eq(cocktailFormulations.glasswareId, glassware.id))
      .leftJoin(iceStyles, eq(cocktailFormulations.iceStyleId, iceStyles.id))
      .leftJoin(sources, eq(cocktailFormulations.sourceId, sources.id))
      .where(eq(cocktailFormulations.status, "published"))
      .orderBy(
        asc(cocktails.name),
        desc(cocktailFormulations.updatedAt),
        desc(cocktailFormulations.createdAt),
        asc(cocktailFormulations.id),
      );

    if (formulationRows.length === 0) return fallbackCocktails;
    const selectedRows = selectNewestPublishedFormulations(formulationRows);
    const formulationIds = selectedRows.map((row) => row.formulationId);
    const [componentRows, stepRows] = await Promise.all([
      connection.db
        .select({
          formulationId: formulationComponents.formulationId,
          ordinal: formulationComponents.ordinal,
          ingredientName: ingredients.name,
          ingredientSlug: ingredients.slug,
          ingredientRaw: formulationComponents.ingredientRaw,
          ingredientNormalized: formulationComponents.ingredientNormalized,
          amountMl: formulationComponents.amountMl,
          quantityKind: formulationComponents.quantityKind,
          quantityMin: formulationComponents.quantityMin,
          quantityMax: formulationComponents.quantityMax,
          unitRaw: formulationComponents.unitRaw,
          optional: formulationComponents.optional,
        })
        .from(formulationComponents)
        .leftJoin(ingredients, eq(formulationComponents.ingredientId, ingredients.id))
        .where(inArray(formulationComponents.formulationId, formulationIds))
        .orderBy(asc(formulationComponents.formulationId), asc(formulationComponents.ordinal)),
      connection.db
        .select({
          formulationId: formulationSteps.formulationId,
          ordinal: formulationSteps.ordinal,
          instruction: formulationSteps.instruction,
        })
        .from(formulationSteps)
        .where(inArray(formulationSteps.formulationId, formulationIds))
        .orderBy(asc(formulationSteps.formulationId), asc(formulationSteps.ordinal)),
    ]);

    return selectedRows.map((row) => {
      const components = componentRows.filter((component) => component.formulationId === row.formulationId);
      const steps = stepRows.filter((step) => step.formulationId === row.formulationId).map((step) => step.instruction);
      const sourceTitle = row.sourceName ?? "Source-linked reference formulation";
      return {
        slug: row.slug,
        name: row.name,
        status: "Canonical",
        ibaCategory: categoryLabel(row.category),
        family: "Family awaiting review",
        base: components[0]?.ingredientName ?? components[0]?.ingredientRaw ?? "Base unresolved",
        description: row.summary ?? `${sourceTitle} formulation; editorial and technical profile awaiting review.`,
        ingredients: components.map((component) => ({
          ingredient: component.ingredientName ?? component.ingredientRaw,
          ingredientSlug: component.ingredientSlug ?? component.ingredientNormalized ?? "unresolved-ingredient",
          role: "Source component",
          ml: component.amountMl === null ? undefined : Number(component.amountMl),
          display: component.amountMl === null ? quantityDisplay(component) : undefined,
          optional: component.optional,
        })),
        steps: steps.length > 0 ? steps : [row.methodRaw ?? "Method not supplied by this source record."],
        technique: row.technique ?? "Technique awaiting review",
        glass: row.glass ?? "Not specified",
        ice: row.ice ?? "Not specified",
        garnish: row.garnishRaw && row.garnishRaw.toLocaleLowerCase("en") !== "n/a" ? row.garnishRaw : null,
        estimatedAbv: row.estimatedAbv === null ? null : Number(row.estimatedAbv),
        expectedDilution: "Not estimated",
        finishedVolume: row.estimatedFinalVolumeMl === null ? "Not estimated" : `${Number(row.estimatedFinalVolumeMl)} ml`,
        difficulty: "Unknown",
        preparationMinutes: null,
        profile: unknownProfile,
        flavors: [],
        tags: [categoryLabel(row.category)],
        sourceTitle,
        sourceUrl: row.sourceLocator ?? row.sourceUrl ?? "https://iba-world.com/cocktails/all-cocktails/",
        sourceRetrieved: null,
        history: null,
        originConfidence: "unknown",
      } satisfies CatalogCocktail;
    });
  } catch (error) {
    if (process.env.REQUIRE_DATABASE === "true") throw error;
    return fallbackCocktails;
  } finally {
    await connection.close();
  }
};

export const getCocktailLibrary = cache(loadCocktailLibrary);

export async function getCocktailBySlug(slug: string): Promise<CatalogCocktail | undefined> {
  return (await getCocktailLibrary()).find((cocktail) => cocktail.slug === slug);
}
