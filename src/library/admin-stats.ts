import "server-only";

import { count, eq } from "drizzle-orm";
import { cocktails as fallbackCocktails, ingredients as fallbackIngredients } from "@/content/catalog";
import { createDatabase } from "@/db/client";
import {
  cocktailFormulations,
  flavorPairCandidates,
  ibaImportStaging,
  importIssues,
  ingredients,
} from "@/db/schema";

export type AdminKnowledgeStats = {
  formulations: number;
  ingredients: number;
  flavorCandidates: number;
  ibaStaged: number;
  openImportIssues: number;
  mode: "postgresql" | "embedded";
};

export async function getAdminKnowledgeStats(): Promise<AdminKnowledgeStats> {
  const fallback: AdminKnowledgeStats = {
    formulations: fallbackCocktails.length,
    ingredients: fallbackIngredients.length,
    flavorCandidates: 1_089,
    ibaStaged: 102,
    openImportIssues: 0,
    mode: "embedded",
  };
  if (!process.env.DATABASE_URL) return fallback;
  const connection = createDatabase();
  try {
    const [formulations, ingredientCount, candidates, staged, openIssues] = await Promise.all([
      connection.db.select({ value: count() }).from(cocktailFormulations),
      connection.db.select({ value: count() }).from(ingredients),
      connection.db.select({ value: count() }).from(flavorPairCandidates),
      connection.db.select({ value: count() }).from(ibaImportStaging),
      connection.db.select({ value: count() }).from(importIssues).where(eq(importIssues.status, "needs_review")),
    ]);
    return {
      formulations: formulations[0]?.value ?? 0,
      ingredients: ingredientCount[0]?.value ?? 0,
      flavorCandidates: candidates[0]?.value ?? 0,
      ibaStaged: staged[0]?.value ?? 0,
      openImportIssues: openIssues[0]?.value ?? 0,
      mode: "postgresql",
    };
  } catch (error) {
    if (process.env.REQUIRE_DATABASE === "true") throw error;
    return fallback;
  } finally {
    await connection.close();
  }
}
