"use client";

import Link from "next/link";
import { Check, ChevronDown, FlaskConical, GlassWater, Snowflake, Timer } from "lucide-react";
import { useMemo, useState } from "react";
import type { CatalogCocktail, DisplayQuantity } from "@/content/catalog";
import { findIngredient } from "@/content/catalog";

type Unit = "ml" | "oz" | "parts";

function niceNumber(value: number) {
  return Number(value.toFixed(2)).toString();
}

function ounceDisplay(ml: number) {
  const quarter = Math.round((ml / 29.5735) * 4) / 4;
  return `${niceNumber(quarter)} oz`;
}

function quantityDisplay(item: DisplayQuantity, unit: Unit, scale: number, smallest: number) {
  if (item.ml == null) return item.display ?? "To taste";
  const ml = item.ml * scale;
  if (unit === "ml") return `${niceNumber(ml)} ml`;
  if (unit === "oz") return ounceDisplay(ml);
  return `${niceNumber(item.ml / smallest)} ${item.ml / smallest === 1 ? "part" : "parts"}`;
}

export function RecipePanel({ cocktail }: { cocktail: CatalogCocktail }) {
  const [unit, setUnit] = useState<Unit>("ml");
  const [serve, setServe] = useState<"full" | "test">("full");
  const scale = serve === "full" ? 1 : 0.25;
  const smallest = useMemo(() => Math.min(...cocktail.ingredients.flatMap((item) => item.ml == null ? [] : [item.ml])), [cocktail.ingredients]);

  return (
    <section className="recipe-panel" aria-labelledby="recipe-title">
      <div className="recipe-panel-head">
        <div><p className="eyebrow">Canonical formulation</p><h2 id="recipe-title">Recipe</h2></div>
        <span className="status-pill">Source linked</span>
      </div>
      <div className="recipe-toggles">
        <fieldset><legend>Measurement</legend>{(["parts", "oz", "ml"] as Unit[]).map((value) => <button key={value} type="button" className={unit === value ? "is-active" : ""} onClick={() => setUnit(value)} aria-pressed={unit === value}>{value === "ml" ? "mL" : value}</button>)}</fieldset>
        <fieldset><legend>Serve size</legend><button type="button" className={serve === "full" ? "is-active" : ""} onClick={() => setServe("full")} aria-pressed={serve === "full"}>Full</button><button type="button" className={serve === "test" ? "is-active" : ""} onClick={() => setServe("test")} aria-pressed={serve === "test"}>Test · ¼</button></fieldset>
      </div>
      <ol className="ingredient-lines">
        {cocktail.ingredients.map((item, index) => {
          const known = findIngredient(item.ingredientSlug);
          return (
            <li key={`${item.ingredientSlug}-${index}`}>
              <span className="ingredient-index">{String(index + 1).padStart(2, "0")}</span>
              <div>{known ? <Link href={`/ingredients/${item.ingredientSlug}`}>{item.ingredient}</Link> : <b>{item.ingredient}</b>}<small>{item.role}{item.optional ? " · optional" : ""}</small></div>
              <strong>{quantityDisplay(item, unit, scale, smallest)}</strong>
            </li>
          );
        })}
      </ol>
      {serve === "test" && <p className="test-serve-note"><FlaskConical size={15} /> Ratios are preserved at one quarter volume. Non-volume measures remain source-native and need bartender judgment.</p>}
      <div className="method-block">
        <p className="eyebrow">Method</p>
        <ol>{cocktail.steps.map((step, index) => <li key={step}><span>{index + 1}</span><p>{step}</p></li>)}</ol>
      </div>
      <div className="service-grid">
        <div><GlassWater size={17} /><span>Glass</span><b>{cocktail.glass}</b></div>
        <div><Snowflake size={17} /><span>Ice</span><b>{cocktail.ice}</b></div>
        <div><Timer size={17} /><span>Time</span><b>{cocktail.preparationMinutes == null ? "Not estimated" : `${cocktail.preparationMinutes} minutes`}</b></div>
        <div><Check size={17} /><span>Garnish</span><b>{cocktail.garnish ?? "None specified"}</b></div>
      </div>
      <details className="source-details"><summary>Source formulation and measurement notes <ChevronDown size={16} /></summary><p>This view preserves the IBA formulation as a reference version. Approximate ABV, dilution and finished volume are application calculations based on typical ingredient properties and explicit technique assumptions; they are not IBA measurements.</p><a href={cocktail.sourceUrl} target="_blank" rel="noreferrer">Open {cocktail.sourceTitle}</a></details>
    </section>
  );
}
