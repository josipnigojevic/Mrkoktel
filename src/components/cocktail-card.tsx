import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { CatalogCocktail } from "@/content/catalog";
import { CocktailArtwork } from "@/components/cocktail-artwork";

function artworkFor(cocktail: CatalogCocktail) {
  const text = `${cocktail.family} ${cocktail.flavors.join(" ")}`.toLowerCase();
  const variant = text.includes("highball") ? "highball" : text.includes("sparkling") ? "flute" : text.includes("old fashioned") || text.includes("bitter") ? "rocks" : "coupe";
  const tone = text.includes("lime") || text.includes("lemon") ? "citrus" : text.includes("bitter orange") ? "ruby" : text.includes("herb") ? "herbal" : "amber";
  return { variant, tone } as const;
}

export function CocktailCard({ cocktail }: { cocktail: CatalogCocktail; priority?: boolean }) {
  const art = artworkFor(cocktail);
  return (
    <article className="cocktail-card card card-interactive">
      <Link href={`/cocktails/${cocktail.slug}`} aria-label={`Open ${cocktail.name}`}>
        <CocktailArtwork compact variant={art.variant} tone={art.tone} label={`${cocktail.name} visual`} />
        <div className="cocktail-card-body">
          <div className="cocktail-card-meta"><span>{cocktail.family}</span><span>{cocktail.estimatedAbv == null ? "ABV unknown" : `~${cocktail.estimatedAbv}% ABV`}</span></div>
          <div className="cocktail-card-title"><h3>{cocktail.name}</h3><ArrowUpRight size={18} aria-hidden="true" /></div>
          <p>{cocktail.description}</p>
          <div className="tag-list">
            {cocktail.flavors.slice(0, 3).map((flavor) => <span className="pill" key={flavor}>{flavor}</span>)}
          </div>
        </div>
      </Link>
    </article>
  );
}
