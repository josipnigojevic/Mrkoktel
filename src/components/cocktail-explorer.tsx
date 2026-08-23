"use client";

import { useMemo, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { CatalogCocktail } from "@/content/catalog";
import { CocktailCard } from "@/components/cocktail-card";

function normalize(value: string) {
  return value.toLocaleLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
}

function cocktailText(cocktail: CatalogCocktail) {
  return normalize([
    cocktail.name,
    cocktail.family,
    cocktail.base,
    cocktail.technique,
    cocktail.glass,
    cocktail.description,
    ...cocktail.flavors,
    ...cocktail.tags,
    ...cocktail.ingredients.map((item) => item.ingredient)
  ].join(" "));
}

export function CocktailExplorer({ items, initialQuery = "" }: { items: CatalogCocktail[]; initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [family, setFamily] = useState("all");
  const [technique, setTechnique] = useState("all");
  const [strength, setStrength] = useState("all");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const families = [...new Set(items.map((item) => item.family))].sort();
  const techniques = [...new Set(items.map((item) => item.technique))].sort();
  const activeCount = [family, technique, strength].filter((value) => value !== "all").length;

  const results = useMemo(() => {
    const normalizedQuery = normalize(query.trim());
    const withoutMatch = normalizedQuery.match(/\bwithout\s+(.+)$/);
    const excluded = withoutMatch?.[1]?.trim() ?? "";
    const positive = withoutMatch ? normalizedQuery.slice(0, withoutMatch.index).trim() : normalizedQuery;
    const tokens = positive.split(/\s+/).filter((token) => token.length > 1 && !["cocktail", "cocktails", "with", "containing"].includes(token));

    return items.filter((item) => {
      const text = cocktailText(item);
      const queryMatches = tokens.every((token) => text.includes(token)) && (!excluded || !text.includes(excluded));
      const familyMatches = family === "all" || item.family === family;
      const techniqueMatches = technique === "all" || item.technique === technique;
      const abv = item.estimatedAbv;
      const strengthMatches = strength === "all"
        || (strength === "low" && abv != null && abv < 15)
        || (strength === "moderate" && abv != null && abv >= 15 && abv < 24)
        || (strength === "high" && abv != null && abv >= 24);
      return queryMatches && familyMatches && techniqueMatches && strengthMatches;
    });
  }, [family, items, query, strength, technique]);

  function reset() {
    setQuery("");
    setFamily("all");
    setTechnique("all");
    setStrength("all");
  }

  return (
    <div className="explorer">
      <div className="explorer-toolbar">
        <label className="explorer-search">
          <span className="sr-only">Search the cocktail library</span>
          <Search size={18} aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, ingredient, spirit, flavor…" autoFocus={initialQuery.length > 0} />
          {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={16} /></button>}
        </label>
        <button className="filter-toggle" type="button" onClick={() => setFiltersOpen((value) => !value)} aria-expanded={filtersOpen}>
          <SlidersHorizontal size={16} /> Filters {activeCount > 0 && <b>{activeCount}</b>}
        </button>
      </div>

      <div className={filtersOpen ? "filter-panel is-open" : "filter-panel"}>
        <label>Family<select value={family} onChange={(event) => setFamily(event.target.value)}><option value="all">All families</option>{families.map((value) => <option value={value} key={value}>{value}</option>)}</select></label>
        <label>Technique<select value={technique} onChange={(event) => setTechnique(event.target.value)}><option value="all">All techniques</option>{techniques.map((value) => <option value={value} key={value}>{value}</option>)}</select></label>
        <label>Strength<select value={strength} onChange={(event) => setStrength(event.target.value)}><option value="all">Any ABV</option><option value="low">Low · under 15%</option><option value="moderate">Moderate · 15-23%</option><option value="high">High · 24%+</option></select></label>
        <button className="button button-ghost button-small" type="button" onClick={reset}>Reset all</button>
      </div>

      <div className="result-line" aria-live="polite"><span>{results.length} {results.length === 1 ? "formulation" : "formulations"}</span><span>Source-linked reference data</span></div>
      {results.length > 0 ? (
        <div className="card-grid explorer-grid">{results.map((cocktail) => <CocktailCard key={cocktail.slug} cocktail={cocktail} />)}</div>
      ) : (
        <div className="empty-state"><Search size={24} /><h2>No exact match in this snapshot.</h2><p>Try fewer terms or reset the filters. The full IBA import can extend this embedded reference set.</p><button className="button button-secondary" onClick={reset}>Reset search</button></div>
      )}
    </div>
  );
}
