import type { Metadata } from "next";
import { CocktailExplorer } from "@/components/cocktail-explorer";
import { getCocktailLibrary } from "@/library/catalog-repository";

export const metadata: Metadata = {
  title: "Cocktail library",
  description: "Search canonical cocktail formulations by family, ingredient, technique, flavor and strength."
};
export const dynamic = "force-dynamic";

export default async function CocktailsPage({ searchParams }: { searchParams: Promise<{ q?: string; focus?: string }> }) {
  const params = await searchParams;
  const cocktails = await getCocktailLibrary();
  return (
    <>
      <header className="page-top">
        <div className="container page-top-grid">
          <div><p className="eyebrow">Reference library</p><h1>Cocktails, with their structure intact.</h1></div>
          <p className="lede">Search formulations by what they are made from, how they behave, and how they are served—not only by name.</p>
        </div>
      </header>
      <section className="page-section library-section"><div className="container"><CocktailExplorer items={cocktails} initialQuery={params.q ?? ""} /></div></section>
    </>
  );
}
