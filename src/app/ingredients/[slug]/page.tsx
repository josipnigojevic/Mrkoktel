import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Database, Network, ShieldCheck, Wine } from "lucide-react";
import { SectionHeading } from "@/components/section-heading";
import { ingredients as fallbackIngredients } from "@/content/catalog";
import { getCocktailLibrary } from "@/library/catalog-repository";
import { getIngredientBySlug } from "@/library/ingredient-repository";

type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";
export function generateStaticParams() { return fallbackIngredients.map((ingredient) => ({ slug: ingredient.slug })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> { const item = await getIngredientBySlug((await params).slug); return item ? { title: item.name, description: item.description } : { title: "Ingredient not found" }; }

export default async function IngredientPage({ params }: Props) {
  const item = await getIngredientBySlug((await params).slug);
  if (!item) notFound();
  const cocktails = await getCocktailLibrary();
  const containing = cocktails.filter((cocktail) => cocktail.ingredients.some((ingredient) => ingredient.ingredientSlug === item.slug));

  return (
    <>
      <section className="ingredient-detail-hero" style={{ "--ingredient-accent": item.accent } as React.CSSProperties}>
        <div className="container ingredient-hero-grid">
          <div><Link className="back-link" href="/ingredients"><ArrowLeft size={15} /> Ingredients</Link><p className="eyebrow">{item.category}</p><h1>{item.name}</h1><p className="lede">{item.description}</p><div className="tag-list">{item.flavorFamilies.map((value) => <span className="pill" key={value}>{value}</span>)}</div></div>
          <div className="ingredient-hero-orb"><i /><span>{item.name.slice(0,2).toUpperCase()}</span><small>{item.alcoholic === null ? "Alcohol status unknown" : item.alcoholic ? `${item.typicalAbv?.[0] ?? "?"}-${item.typicalAbv?.[1] ?? "?"}% typical ABV` : "Alcohol-free"}</small></div>
        </div>
      </section>
      <section className="page-section ingredient-detail-main"><div className="container ingredient-detail-grid">
        <div className="ingredient-knowledge">
          <section className="knowledge-card card"><p className="eyebrow">Dominant character</p>{item.dominantFlavors.length ? <div className="large-tag-grid">{item.dominantFlavors.map((value, index) => <span key={value}><small>0{index+1}</small><b>{value}</b></span>)}</div> : <p className="muted">No reviewed flavor descriptors are available.</p>}</section>
          <section className="knowledge-card card"><p className="eyebrow">Cocktail contributions</p><h2>One pour, several roles.</h2>{item.roles.length ? <div className="role-list">{item.roles.map((role) => <span key={role}><ShieldCheck size={15} /><b>{role}</b></span>)}</div> : <p className="muted">Role assignments await review.</p>}</section>
          <section className="knowledge-card card"><p className="eyebrow">Pairing graph</p><h2>Reviewed relationships</h2><p className="muted">These links suggest flavor compatibility. They do not prove structural fit or balanced quantities.</p><div className="pair-columns"><div><small>Common or supported</small>{item.pairings.map((pair) => <span key={pair}><i />{pair}<em>supported</em></span>)}</div><div><small>Unusual / contextual</small>{item.unusualPairings.length ? item.unusualPairings.map((pair) => <span key={pair}><i />{pair}<em>review</em></span>) : <p>No reviewed unusual pairs in this snapshot.</p>}</div></div></section>
        </div>
        <aside className="ingredient-sidebar">
          <section className="card fact-list"><div><Wine size={16} /><span>Alcohol</span><b>{item.alcoholic === null ? "Unknown" : item.alcoholic ? `${item.typicalAbv?.[0]}-${item.typicalAbv?.[1]}% typical` : "None"}</b></div><div><Database size={16} /><span>Data confidence</span><b>{item.confidence}</b></div><div><Network size={16} /><span>Flavor families</span><b>{item.flavorFamilies.length ? item.flavorFamilies.join(", ") : "Not classified"}</b></div></section>
          <section className="card storage-card"><p className="eyebrow">Storage</p><p>{item.storage}</p></section>
          <section className="card storage-card"><p className="eyebrow">Contextual substitutes</p>{item.substitutes.length ? <ul>{item.substitutes.map((value) => <li key={value}>{value}</li>)}</ul> : <p>No reviewed substitute.</p>}<small>Substitution still requires quantity and balance recalculation.</small></section>
        </aside>
      </div></section>
      {containing.length > 0 && <section className="page-section containing-section"><div className="container"><SectionHeading eyebrow="In the library" title={`Cocktails containing ${item.name}`} /><div className="compact-cocktail-list">{containing.map((cocktail) => <Link href={`/cocktails/${cocktail.slug}`} key={cocktail.slug}><span>{cocktail.family}</span><h3>{cocktail.name}</h3><p>{cocktail.description}</p><ArrowRight size={17} /></Link>)}</div></div></section>}
    </>
  );
}
