"use client";

import Link from "next/link";
import { ArrowUpRight, Search, X } from "lucide-react";
import { useState } from "react";
import type { CatalogIngredient } from "@/content/catalog";

export function IngredientExplorer({ items }: { items: CatalogIngredient[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const categories = [...new Set(items.map((item) => item.category))].sort();
  const q = query.toLowerCase().trim();
  const results = items.filter((item) => {
    const text = [item.name, item.category, item.description, ...item.flavorFamilies, ...item.dominantFlavors, ...item.roles, ...item.pairings].join(" ").toLowerCase();
    return (!q || text.includes(q)) && (category === "all" || item.category === category);
  });

  return (
    <div className="ingredient-explorer">
      <div className="ingredient-toolbar">
        <label className="explorer-search"><span className="sr-only">Search ingredients</span><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Gin, citrus, herbal, acid…" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={16} /></button>}</label>
        <label className="category-select"><span className="sr-only">Filter by category</span><select value={category} onChange={(event) => setCategory(event.target.value)}><option value="all">Every category</option>{categories.map((value) => <option key={value}>{value}</option>)}</select></label>
      </div>
      <p className="result-line"><span>{results.length} source-linked ingredient profiles</span><span>Unknown measurements remain null</span></p>
      <div className="ingredient-grid">
        {results.map((ingredient) => (
          <article className="ingredient-card card card-interactive" key={ingredient.slug} style={{ "--ingredient-accent": ingredient.accent } as React.CSSProperties}>
            <Link href={`/ingredients/${ingredient.slug}`}>
              <div className="ingredient-orb"><i /><span>{ingredient.name.slice(0, 2).toUpperCase()}</span></div>
              <div className="ingredient-card-body">
                <div className="cocktail-card-meta"><span>{ingredient.category}</span><span>{ingredient.alcoholic === null ? "ABV unknown" : ingredient.alcoholic ? `${ingredient.typicalAbv?.[0] ?? "?"}-${ingredient.typicalAbv?.[1] ?? "?"}% ABV` : "Non-alcoholic"}</span></div>
                <div className="cocktail-card-title"><h3>{ingredient.name}</h3><ArrowUpRight size={18} /></div>
                <p>{ingredient.description}</p>
                <div className="tag-list">{ingredient.dominantFlavors.slice(0, 3).map((flavor) => <span className="pill" key={flavor}>{flavor}</span>)}</div>
              </div>
            </Link>
          </article>
        ))}
      </div>
      {results.length === 0 && <div className="empty-state"><Search size={24} /><h2>No reviewed profile found.</h2><p>Try a broader flavor, role or category.</p><button className="button button-secondary" onClick={() => { setQuery(""); setCategory("all"); }}>Reset</button></div>}
    </div>
  );
}
