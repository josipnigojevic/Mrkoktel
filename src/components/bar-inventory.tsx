"use client";

import Link from "next/link";
import { Check, ChevronRight, PackageCheck, Search, Sparkles } from "lucide-react";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { CatalogCocktail } from "@/content/catalog";

const STORAGE_KEY = "mr-koktel:inventory:v1";
const INVENTORY_EVENT = "mr-koktel:inventory-change";
const EMPTY_INVENTORY = "[]";

function inventorySnapshot() {
  try { return localStorage.getItem(STORAGE_KEY) ?? EMPTY_INVENTORY; } catch { return EMPTY_INVENTORY; }
}

function subscribeInventory(onStoreChange: () => void) {
  const storageListener = (event: StorageEvent) => { if (event.key === STORAGE_KEY) onStoreChange(); };
  window.addEventListener("storage", storageListener);
  window.addEventListener(INVENTORY_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", storageListener);
    window.removeEventListener(INVENTORY_EVENT, onStoreChange);
  };
}

function writeInventory(values: Iterable<string>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...values].sort()));
    window.dispatchEvent(new Event(INVENTORY_EVENT));
  } catch {
    // Storage can be unavailable in privacy modes; the next snapshot stays empty.
  }
}

export function BarInventory({ cocktails }: { cocktails: CatalogCocktail[] }) {
  const all = useMemo(() => {
    const map = new Map<string, string>();
    for (const cocktail of cocktails) for (const item of cocktail.ingredients) if (!item.optional) map.set(item.ingredientSlug, item.ingredient);
    return [...map].map(([slug, name]) => ({ slug, name })).sort((a,b) => a.name.localeCompare(b.name));
  }, [cocktails]);
  const serializedInventory = useSyncExternalStore(subscribeInventory, inventorySnapshot, () => EMPTY_INVENTORY);
  const available = useMemo(() => {
    try { return new Set(JSON.parse(serializedInventory) as string[]); } catch { return new Set<string>(); }
  }, [serializedInventory]);
  const [query, setQuery] = useState("");

  const classified = useMemo(() => cocktails.map((cocktail) => {
    const required = cocktail.ingredients.filter((item) => !item.optional).map((item) => item.ingredientSlug);
    const missing = required.filter((slug) => !available.has(slug));
    const status = missing.length === 0 ? "Ready" : missing.length === 1 ? "Missing one" : missing.length === 2 ? "Missing two" : "Needs stock";
    return { cocktail, missing, status };
  }).sort((a,b) => a.missing.length - b.missing.length || a.cocktail.name.localeCompare(b.cocktail.name)), [available, cocktails]);
  const shown = all.filter((item) => item.name.toLowerCase().includes(query.toLowerCase()));

  function toggle(slug: string) {
    const next = new Set(available);
    if (next.has(slug)) next.delete(slug); else next.add(slug);
    writeInventory(next);
  }

  return (
    <div className="bar-workspace">
      <section className="inventory-panel card">
        <div className="inventory-head"><div><p className="eyebrow">Inventory</p><h2>{available.size} ingredients on hand</h2></div><button type="button" className="button button-ghost button-small" onClick={() => writeInventory([])}>Clear</button></div>
        <label className="inventory-search"><Search size={16} /><span className="sr-only">Filter inventory ingredients</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find an ingredient" /></label>
        <div className="inventory-list">{shown.map((item) => <label key={item.slug} className={available.has(item.slug) ? "is-available" : ""}><input type="checkbox" checked={available.has(item.slug)} onChange={() => toggle(item.slug)} /><span><Check size={13} /></span><b>{item.name}</b></label>)}</div>
      </section>
      <section className="makeable-panel">
        <div className="makeable-summary card"><PackageCheck size={20} /><div><span>Ready now</span><b>{classified.filter((item) => item.missing.length === 0).length}</b></div><div><span>Missing one</span><b>{classified.filter((item) => item.missing.length === 1).length}</b></div><div><span>Missing two</span><b>{classified.filter((item) => item.missing.length === 2).length}</b></div></div>
        <Link className="generate-from-bar" href={`/create?available=${encodeURIComponent([...available].sort().join(","))}`}><Sparkles size={19} /><div><b>Generate from my bar</b><span>The engine treats your inventory as a hard availability constraint.</span></div><ChevronRight size={18} /></Link>
        <div className="makeable-list">{classified.map(({ cocktail, missing, status }) => <Link href={`/cocktails/${cocktail.slug}`} key={cocktail.slug} className="card card-interactive"><div><span className={`availability availability-${missing.length}`}>{status}</span><h3>{cocktail.name}</h3><p>{missing.length === 0 ? "Every required ingredient is marked available." : `Missing: ${missing.map((slug) => all.find((item) => item.slug === slug)?.name ?? slug).join(", ")}`}</p></div><ChevronRight size={18} /></Link>)}</div>
      </section>
    </div>
  );
}
