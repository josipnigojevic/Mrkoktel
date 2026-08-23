import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, CircleDashed, Database, FlaskConical, LockKeyhole, Network, Scale, Shuffle } from "lucide-react";

export const metadata: Metadata = { title: "Method", description: "How Mr Koktel separates cocktail structure, flavor evidence, balance, technique and physical compatibility." };

const layers = [
  ["Flavor", "Do the ingredients have reviewed complementary, contrasting or bridge evidence?", "A pairing never proves a valid recipe."],
  ["Structure", "Does each ingredient fit a required or optional role in the chosen archetype?", "Roles are many-to-many."],
  ["Balance", "Do quantities land inside the archetype's sugar, acid, alcohol, bitter, salt and body windows?", "Raw measurements and perception heuristics stay separate."],
  ["Physical", "Will protein, fat, acid, particles, temperature and carbonation behave under this technique?", "Context can turn a conflict into an intentional preparation."],
  ["Service", "Do final volume, ice, glass, temperature, carbonation and garnish fit the format?", "A good mixture can still be the wrong serve."],
];

export default function MethodPage() {
  return (
    <>
      <header className="method-hero"><div className="narrow-container"><p className="eyebrow">Transparent by design</p><h1>The software cannot taste.</h1><p className="lede">It can construct a valid search space, calculate what is measurable, apply documented heuristics, reject known failures and show its reasoning. That is high-confidence procedural design—not a promise of perfection.</p></div></header>

      <section className="page-section method-principle"><div className="container">
        <div className="principle-line"><span><Network size={17} /></span><h2>Flavor says “possibly.”</h2><p>Reviewed relationships identify plausible sensory directions.</p></div>
        <div className="principle-line"><span><Scale size={17} /></span><h2>Structure and balance say “viable.”</h2><p>Roles, quantities and multidimensional targets make a recipe credible.</p></div>
        <div className="principle-line"><span><FlaskConical size={17} /></span><h2>Technique says “makeable.”</h2><p>Physical checks and service rules decide whether it can be prepared as written.</p></div>
      </div></section>

      <section className="page-section method-pipeline"><div className="container">
        <p className="eyebrow">Generator pipeline</p><h2>A bounded search, not a shuffled ingredient list.</h2>
        <div className="pipeline-list">
          {[
            ["01", "Normalize constraints", "Required, excluded, available and locked ingredients become one stable constraint document."],
            ["02", "Choose viable archetypes", "Families that cannot honor the brief are removed before ingredient selection."],
            ["03", "Fill the hardest roles first", "Stable candidate pools are pruned by role, intensity, evidence, physical rules and availability."],
            ["04", "Optimize practical quantities", "Bartender increments are explored inside archetype ratio ranges; every contribution is recalculated."],
            ["05", "Apply independent hard gates", "Structure, exclusions, physical behavior, technique, volume and ABV cannot be averaged away."],
            ["06", "Score valid survivors", "Balance, flavor evidence, focus, aroma, texture, serving fit and data confidence form a visible vector."],
            ["07", "Select within the strongest band", "A versioned seeded PRNG creates variety only among recipes that already passed."],
            ["08", "Render the trace", "Names, descriptions and explanations come from structured facts and deterministic templates."],
          ].map(([index,title,copy]) => <article key={index}><span>{index}</span><div><h3>{title}</h3><p>{copy}</p></div><CheckCircle2 size={17} /></article>)}
        </div>
      </div></section>

      <section className="page-section compatibility-section"><div className="container">
        <p className="eyebrow">Compatibility is plural</p><h2>Five layers. No single magic score.</h2>
        <div className="compatibility-table" role="table" aria-label="Compatibility layers">
          {layers.map(([name, question, limit]) => <div role="row" key={name}><b role="cell">{name}</b><p role="cell">{question}</p><span role="cell">{limit}</span></div>)}
        </div>
      </div></section>

      <section className="page-section measurements-section"><div className="container measurements-grid">
        <div><p className="eyebrow">Measured first</p><h2>What the engine calculates.</h2><p className="lede">Pure ethanol volume, ingredient volume, sugar mass, titratable acid, salt, explicit carbonated top, added water, final volume and approximate final ABV.</p><div className="formula-card"><code>final ABV = Σ(volume × ingredient ABV) ÷ final liquid volume</code><small>Final liquid includes explicit mixers and estimated melt water. Missing ABV metadata returns uncertainty, not zero.</small></div></div>
        <div className="heuristic-list">
          <article><Database size={17} /><div><b>pH is not titratable acidity</b><p>Both may be stored; the engine never converts one into the other without source data.</p></div></article>
          <article><Scale size={17} /><div><b>Brix is not always sugar</b><p>Juice and alcoholic refractometer readings are not silently treated as sucrose concentration.</p></div></article>
          <article><CircleDashed size={17} /><div><b>Dilution has a denominator</b><p>Displayed dilution is water as a share of final liquid. Internally, added water versus pre-chill mix is also retained.</p></div></article>
          <article><AlertTriangle size={17} /><div><b>Ranges beat false precision</b><p>Brand, fruit, ice, temperature and bartender technique make many inputs variable.</p></div></article>
        </div>
      </div></section>

      <section className="page-section source-method" id="sources"><div className="container">
        <p className="eyebrow">Source handling</p><h2>Evidence stays attached.</h2>
        <div className="source-method-grid">
          <article><span><Database size={19} /></span><small>Canonical formulations</small><h3>International Bartenders Association</h3><p>The importer discovers all paginated cards, snapshots each public page, preserves raw ingredient lines and stages unresolved units or names for review.</p><a href="https://iba-world.com/cocktails/all-cocktails/" target="_blank" rel="noreferrer">Official IBA index <ArrowRight size={14} /></a></article>
          <article><span><Network size={19} /></span><small>Flavor evidence</small><h3>The Flavor Thesaurus</h3><p>The supplied edition contains 99 headings in 16 editorial families and 1,089 distinct pair entries. Only endpoints, family and page locator are extracted; source prose is not shipped.</p><Link href="/ingredients">Browse reviewed profiles <ArrowRight size={14} /></Link></article>
          <article><span><FlaskConical size={19} /></span><small>Calibration evidence</small><h3>Food science and bar practice</h3><p>Research informs starting ranges for dilution, ethanol perception, acid, carbonation and foams. Heuristics are versioned and labeled rather than presented as universal laws.</p><a href="https://cookingissues.com/2010/09/02/cocktail-science-in-general-part-1-of-2/" target="_blank" rel="noreferrer">Dilution research <ArrowRight size={14} /></a></article>
        </div>
      </div></section>

      <section className="page-section no-ai-section"><div className="narrow-container"><LockKeyhole size={27} /><p className="eyebrow">Runtime boundary</p><h2>No model, prompt, embedding or AI service exists in the application.</h2><p>The generator, names, descriptions, substitutions and explanations are ordinary versioned code operating on reviewed structured data. The deployed product remains fully useful without internet access.</p><Link className="button" href="/create">Try the procedural engine <Shuffle size={15} /></Link></div></section>
    </>
  );
}
