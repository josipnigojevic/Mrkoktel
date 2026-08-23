import Link from "next/link";
import { ArrowRight, BookOpen, FlaskConical, Network, Search, Sparkles } from "lucide-react";
import { CocktailArtwork } from "@/components/cocktail-artwork";
import { CocktailCard } from "@/components/cocktail-card";
import { SectionHeading } from "@/components/section-heading";
import { cocktails } from "@/content/catalog";

export default function HomePage() {
  const featured = ["daiquiri", "negroni", "last-word"].map((slug) => cocktails.find((item) => item.slug === slug)!).filter(Boolean);

  return (
    <>
      <section className="home-hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">Structure before serendipity</p>
            <h1>Every good drink has a reason.</h1>
            <p className="lede">A professional cocktail library and transparent procedural design engine—built from roles, ratios, measured balance and reviewed flavor evidence.</p>
            <div className="button-row">
              <Link className="button" href="/create">Create a cocktail <ArrowRight size={16} /></Link>
              <Link className="button button-secondary" href="/cocktails">Browse the canon</Link>
            </div>
            <div className="hero-stats" aria-label="Platform source statistics">
              <div><strong>102</strong><span>IBA web references</span></div>
              <div><strong>1,089</strong><span>pairing leads for human review</span></div>
              <div><strong>0</strong><span>runtime AI dependencies</span></div>
            </div>
          </div>
          <div className="hero-art-wrap">
            <CocktailArtwork variant="coupe" tone="amber" label="An amber cocktail glowing in a coupe" />
            <div className="hero-art-note note-one"><span>01</span><b>Archetype</b><small>Balanced sour</small></div>
            <div className="hero-art-note note-two"><span>02</span><b>Confidence</b><small>High · 87/100</small></div>
          </div>
        </div>
      </section>

      <section className="home-search-section">
        <div className="container">
          <form className="search-command" action="/cocktails" role="search">
            <Search size={21} aria-hidden="true" />
            <label className="sr-only" htmlFor="home-search">Search cocktails or ingredients</label>
            <input id="home-search" name="q" placeholder="Search Daiquiri, gin, low ABV…" autoComplete="off" />
            <button type="submit">Explore <ArrowRight size={15} /></button>
          </form>
          <p className="search-suggestions">Try <Link href="/cocktails?q=stirred+whiskey">stirred whiskey</Link>, <Link href="/cocktails?q=low+abv">low ABV aperitif</Link>, or <Link href="/cocktails?q=chartreuse">Chartreuse</Link>.</p>
        </div>
      </section>

      <section className="page-section home-featured">
        <div className="container">
          <SectionHeading eyebrow="The library" title="Reference drinks, not anonymous recipe cards." copy="Each cocktail keeps its formulation, units, estimated technical profile, uncertainty, and source attached." action={<Link className="button button-secondary button-small" href="/cocktails">All cocktails <ArrowRight size={14} /></Link>} />
          <div className="card-grid">
            {featured.map((cocktail, index) => <CocktailCard key={cocktail.slug} cocktail={cocktail} priority={index === 0} />)}
          </div>
        </div>
      </section>

      <section className="page-section engine-strip">
        <div className="container">
          <SectionHeading eyebrow="Inside the engine" title="Randomness chooses. Rules decide what is allowed." copy="Flavor compatibility, structure, quantities, physical behavior and service are checked independently before a candidate earns a score." />
          <div className="engine-steps">
            <article><span><BookOpen size={18} /></span><small>01 / Structure</small><h3>Choose a viable family</h3><p>Required roles, ratio windows, technique, volume and service format define a valid search space.</p></article>
            <article><span><Network size={18} /></span><small>02 / Relationships</small><h3>Build around evidence</h3><p>Reviewed flavor links and bridge ingredients inform selection without pretending that pairing alone proves balance.</p></article>
            <article><span><FlaskConical size={18} /></span><small>03 / Balance</small><h3>Calculate the full vector</h3><p>Sugar, acid, alcohol, dilution, bitterness, salinity, body, aroma and texture remain separate dimensions.</p></article>
            <article><span><Sparkles size={18} /></span><small>04 / Selection</small><h3>Reveal a strong result</h3><p>Hard failures are rejected. Seeded controlled randomness chooses only from the strongest surviving band.</p></article>
          </div>
          <div className="engine-proof">
            <div>
              <p className="eyebrow">A visible reasoning trail</p>
              <h3>“Why this works” is generated from facts the engine already used.</h3>
            </div>
            <div className="proof-lines">
              <span><b>Role coverage</b><i>Base · acid · sweet · aroma</i><em>Pass</em></span>
              <span><b>Balance window</b><i>Within Sour v1.2 target</i><em>Pass</em></span>
              <span><b>Pair evidence</b><i>3 approved · 1 bridge</i><em>Strong</em></span>
              <span><b>Physical checks</b><i>Shake · fine strain · serve up</i><em>Pass</em></span>
            </div>
          </div>
        </div>
      </section>

      <section className="page-section home-create-cta">
        <div className="container cta-grid">
          <div>
            <p className="eyebrow">Your brief, honored</p>
            <h2>Rum. Refreshing. Citrus. Not too sweet.</h2>
            <p className="lede">Set the direction, exclude what you dislike, lock what you love. The engine rebuilds the drink around those constraints and balances it again.</p>
            <Link className="button" href="/create">Open the design bench <ArrowRight size={16} /></Link>
          </div>
          <div className="constraint-stack" aria-label="Example generator constraints">
            <span><small>Base</small><b>Rum</b><em>Locked</em></span>
            <span><small>Character</small><b>Refreshing</b><em>Required</em></span>
            <span><small>Flavor</small><b>Citrus</b><em>Required</em></span>
            <span><small>Sweetness</small><b>Dry to balanced</b><em>Target</em></span>
            <span><small>Excluded</small><b>Pineapple</b><em>Never use</em></span>
          </div>
        </div>
      </section>
    </>
  );
}
