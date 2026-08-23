import type { Metadata } from "next";
import { IngredientExplorer } from "@/components/ingredient-explorer";
import { getIngredientLibrary } from "@/library/ingredient-repository";

export const metadata: Metadata = { title: "Ingredient library", description: "Explore cocktail ingredients by roles, measurable properties, flavor families and reviewed pairings." };

export const dynamic = "force-dynamic";

export default async function IngredientsPage() {
  const ingredients = await getIngredientLibrary();
  return (
    <>
      <header className="page-top ingredient-page-top"><div className="container page-top-grid"><div><p className="eyebrow">Ingredient knowledge</p><h1>Ingredients are more than labels.</h1></div><p className="lede">Each profile separates alcohol, sugar, acid, bitterness, body, aroma, roles and evidence—because one modifier can change several dimensions at once.</p></div></header>
      <section className="page-section library-section"><div className="container"><IngredientExplorer items={ingredients} /></div></section>
    </>
  );
}
