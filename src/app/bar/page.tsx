import type { Metadata } from "next";
import { BarInventory } from "@/components/bar-inventory";
import { getCocktailLibrary } from "@/library/catalog-repository";

export const metadata: Metadata = { title: "My bar", description: "Track available ingredients, see what is ready to make, and constrain procedural generation to your bar." };

export const dynamic = "force-dynamic";

export default async function BarPage() {
  const cocktails = await getCocktailLibrary();
  return <><header className="page-top"><div className="container page-top-grid"><div><p className="eyebrow">What can I make?</p><h1>Your shelf, turned into a plan.</h1></div><p className="lede">Mark what is available on this device. The library separates ready drinks from near misses, and generation can stay strictly inside your inventory.</p></div></header><section className="page-section bar-section"><div className="container"><BarInventory cocktails={cocktails} /></div></section></>;
}
