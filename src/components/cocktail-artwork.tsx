import { clsx } from "clsx";

type CocktailArtworkProps = {
  variant?: "coupe" | "rocks" | "highball" | "flute";
  tone?: "citrus" | "ruby" | "amber" | "herbal" | "clear";
  compact?: boolean;
  label?: string;
};

export function CocktailArtwork({ variant = "coupe", tone = "amber", compact = false, label }: CocktailArtworkProps) {
  return (
    <div className={clsx("cocktail-art", `glass-${variant}`, `tone-${tone}`, compact && "is-compact")} role="img" aria-label={label ?? `${tone} cocktail in a ${variant} glass`}>
      <div className="art-glow" />
      <div className="art-surface" />
      <div className="art-glass">
        <div className="art-liquid"><span className="art-bubble one" /><span className="art-bubble two" /><span className="art-bubble three" /></div>
        <div className="art-garnish" />
        <div className="art-stem" />
        <div className="art-foot" />
      </div>
    </div>
  );
}
