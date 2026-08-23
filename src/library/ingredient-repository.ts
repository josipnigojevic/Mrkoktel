import "server-only";

import { asc, eq } from "drizzle-orm";
import { cache } from "react";
import { ingredients as fallbackIngredients, type CatalogIngredient } from "@/content/catalog";
import { createDatabase } from "@/db/client";
import {
  flavorFamilies,
  flavorHeadings,
  flavorRelationships,
  ingredientCategories,
  ingredientFlavorHeadings,
  ingredientRoles,
  ingredients,
  roles,
} from "@/db/schema";

const loadIngredientLibrary = async (): Promise<CatalogIngredient[]> => {
  if (!process.env.DATABASE_URL) return fallbackIngredients;
  const connection = createDatabase();
  try {
    const [ingredientRows, roleRows, flavorRows, relationshipRows] = await Promise.all([
      connection.db
        .select({
          id: ingredients.id,
          slug: ingredients.slug,
          name: ingredients.name,
          category: ingredientCategories.name,
          abvMin: ingredients.abvMin,
          abvMax: ingredients.abvMax,
          storage: ingredients.storageNote,
          confidence: ingredients.confidence,
          accent: ingredients.colorHex,
          preparationState: ingredients.preparationState,
        })
        .from(ingredients)
        .leftJoin(ingredientCategories, eq(ingredients.categoryId, ingredientCategories.id))
        .orderBy(asc(ingredients.name)),
      connection.db
        .select({ ingredientId: ingredientRoles.ingredientId, role: roles.name })
        .from(ingredientRoles)
        .innerJoin(roles, eq(ingredientRoles.roleId, roles.id))
        .orderBy(asc(roles.name)),
      connection.db
        .select({
          ingredientId: ingredientFlavorHeadings.ingredientId,
          flavor: flavorHeadings.name,
          family: flavorFamilies.name,
        })
        .from(ingredientFlavorHeadings)
        .innerJoin(flavorHeadings, eq(ingredientFlavorHeadings.headingId, flavorHeadings.id))
        .leftJoin(flavorFamilies, eq(flavorHeadings.familyId, flavorFamilies.id))
        .orderBy(asc(flavorHeadings.name)),
      connection.db
        .select({
          a: flavorRelationships.ingredientAId,
          b: flavorRelationships.ingredientBId,
          type: flavorRelationships.type,
          status: flavorRelationships.status,
        })
        .from(flavorRelationships),
    ]);
    if (ingredientRows.length === 0) return fallbackIngredients;
    const nameById = new Map(ingredientRows.map((item) => [item.id, item.name]));

    return ingredientRows.map((item) => {
      const attachedFlavors = flavorRows.filter((flavor) => flavor.ingredientId === item.id);
      const common: string[] = [];
      const unusual: string[] = [];
      for (const relationship of relationshipRows) {
        if (relationship.status !== "approved") continue;
        const peerId = relationship.a === item.id ? relationship.b : relationship.b === item.id ? relationship.a : null;
        if (peerId === null) continue;
        const peer = nameById.get(peerId);
        if (!peer) continue;
        if (relationship.type === "unusual_established" || relationship.type === "context_dependent") unusual.push(peer);
        else if (relationship.type !== "problematic") common.push(peer);
      }
      const min = item.abvMin === null ? null : Number(item.abvMin);
      const max = item.abvMax === null ? null : Number(item.abvMax);
      const abv = min === null || max === null ? null : [min, max] as [number, number];
      const flavorNames = [...new Set(attachedFlavors.map((flavor) => flavor.flavor))];
      return {
        slug: item.slug,
        name: item.name,
        category: item.category ?? "Unclassified",
        alcoholic: max === null ? null : max > 0,
        typicalAbv: abv,
        description: item.preparationState
          ? `${item.name} (${item.preparationState}); a structured profile whose editorial description is awaiting review.`
          : `${item.name}; a structured profile whose editorial description is awaiting review.`,
        flavorFamilies: [...new Set(attachedFlavors.flatMap((flavor) => flavor.family ? [flavor.family] : []))],
        dominantFlavors: flavorNames,
        roles: roleRows.filter((role) => role.ingredientId === item.id).map((role) => role.role),
        pairings: [...new Set(common)].sort(),
        unusualPairings: [...new Set(unusual)].sort(),
        substitutes: [],
        storage: item.storage ?? "No reviewed storage note is available.",
        confidence: item.confidence === "high" ? "high" : item.confidence === "medium" ? "medium" : "limited",
        accent: item.accent ?? "#d6ad63",
      } satisfies CatalogIngredient;
    });
  } catch (error) {
    if (process.env.REQUIRE_DATABASE === "true") throw error;
    return fallbackIngredients;
  } finally {
    await connection.close();
  }
};

export const getIngredientLibrary = cache(loadIngredientLibrary);

export async function getIngredientBySlug(slug: string) {
  return (await getIngredientLibrary()).find((ingredient) => ingredient.slug === slug);
}
