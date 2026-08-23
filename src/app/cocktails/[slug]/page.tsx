import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Beaker, Clock3, Droplets, Gauge, Wine } from "lucide-react";
import { CocktailArtwork } from "@/components/cocktail-artwork";
import { CocktailCard } from "@/components/cocktail-card";
import { ProfileMeter } from "@/components/profile-meter";
import { RecipePanel } from "@/components/recipe-panel";
import { SectionHeading } from "@/components/section-heading";
import { cocktails as fallbackCocktails } from "@/content/catalog";
import { getCocktailBySlug, getCocktailLibrary } from "@/library/catalog-repository";

type Props = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";
export function generateStaticParams() { return fallbackCocktails.map((cocktail) => ({ slug: cocktail.slug })); }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const cocktail = await getCocktailBySlug(slug);
  return cocktail ? { title: cocktail.name, description: cocktail.description } : { title: "Cocktail not found" };
}

export default async function CocktailDetailPage({ params }: Props) {
  const { slug } = await params;
  const cocktail = await getCocktailBySlug(slug);
  if (!cocktail) notFound();
  const cocktails = await getCocktailLibrary();
  const text = `${cocktail.family} ${cocktail.flavors.join(" ")}`.toLowerCase();
  const tone = text.includes("lime") || text.includes("lemon") ? "citrus" : text.includes("bitter") ? "ruby" : text.includes("herb") ? "herbal" : "amber";
  const variant = cocktail.glass.toLowerCase().includes("old fashioned") ? "rocks" : cocktail.glass.toLowerCase().includes("flute") ? "flute" : cocktail.glass.toLowerCase().includes("highball") ? "highball" : "coupe";
  const related = cocktails.filter((item) => item.slug !== cocktail.slug && (item.family === cocktail.family || item.base === cocktail.base || item.flavors.some((flavor) => cocktail.flavors.includes(flavor)))).slice(0, 3);

  return (
    <>
      <section className="cocktail-detail-hero">
        <div className="container detail-hero-grid">
          <div className="detail-copy">
            <Link className="back-link" href="/cocktails"><ArrowLeft size={15} /> Library</Link>
            <div className="detail-kickers"><span className="status-pill">{cocktail.status}</span><span className="pill">{cocktail.ibaCategory}</span></div>
            <h1>{cocktail.name}</h1>
            <p className="detail-family">{cocktail.family} · {cocktail.base}</p>
            <p className="lede">{cocktail.description}</p>
            <div className="tag-list">{cocktail.tags.map((tag) => <span className="pill" key={tag}>{tag}</span>)}</div>
          </div>
          <CocktailArtwork variant={variant} tone={tone} label={`${cocktail.name} cocktail presentation`} />
        </div>
      </section>

      <section className="detail-main page-section">
        <div className="container detail-main-grid">
          <RecipePanel cocktail={cocktail} />
          <aside className="technical-sidebar">
            <section className="technical-card card"><p className="eyebrow">Profile</p><h2>At a glance</h2><ProfileMeter profile={cocktail.profile} /></section>
            <section className="technical-card technical-grid-card card">
              <div><Gauge size={17} /><span>Approx. ABV</span><b>{cocktail.estimatedAbv == null ? "Unknown" : `${cocktail.estimatedAbv}%`}</b></div>
              <div><Droplets size={17} /><span>Dilution</span><b>{cocktail.expectedDilution}</b></div>
              <div><Beaker size={17} /><span>Finished</span><b>{cocktail.finishedVolume}</b></div>
              <div><Clock3 size={17} /><span>Difficulty</span><b>{cocktail.difficulty}</b></div>
            </section>
            <section className="technical-card caveat-card card"><Wine size={18} /><div><b>Approximation, made visible</b><p>Fruit, brands, temperature, ice and bartender technique vary. Technical values are useful ranges, not laboratory results.</p></div></section>
          </aside>
        </div>
      </section>

      <section className="story-section page-section">
        <div className="narrow-container">
          <p className="eyebrow">Story and provenance</p>
          <h2>Unknown stays unknown.</h2>
          {cocktail.history ? <p className="story-copy">{cocktail.history}</p> : <p className="story-copy">This reference snapshot does not include a verified historical summary. The source formulation is shown without adding an origin story that has not been reviewed.</p>}
          <div className="source-card"><div><span>Reference formulation</span><h3>{cocktail.sourceTitle}</h3><p>{cocktail.sourceRetrieved ? `Retrieved ${cocktail.sourceRetrieved}` : "Retrieval date is recorded in the source/import ledger"} · canonical/reference status · origin confidence: {cocktail.originConfidence}</p></div><a className="icon-button" href={cocktail.sourceUrl} target="_blank" rel="noreferrer" aria-label={`Open ${cocktail.sourceTitle}`}><ArrowUpRight size={18} /></a></div>
        </div>
      </section>

      {related.length > 0 && <section className="page-section related-section"><div className="container"><SectionHeading eyebrow="Structural neighbors" title="Related cocktails" copy="Selected by shared family, base or flavor—not a recommendation model." /><div className="card-grid">{related.map((item) => <CocktailCard cocktail={item} key={item.slug} />)}</div></div></section>}
    </>
  );
}
