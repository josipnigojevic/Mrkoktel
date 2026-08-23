import type { Metadata } from "next";
import { DesignBench } from "@/components/design-bench";
import { ARCHETYPES, REFERENCE_INGREDIENTS } from "@/domain";

export const metadata: Metadata = {
  title: "Design a cocktail",
  description: "Design a reproducible cocktail with deterministic rules, explicit constraints and a complete technical trace.",
};

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{ available?: string }>;
}) {
  const params = await searchParams;
  const knownIds = new Set(REFERENCE_INGREDIENTS.map((ingredient) => ingredient.id as string));
  const initialAvailable = (params.available ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter((value) => knownIds.has(value));

  return (
    <>
      <header className="page-top create-page-top">
        <div className="container page-top-grid">
          <div>
            <p className="eyebrow">Procedural design bench</p>
            <h1>Set the brief. Inspect every decision.</h1>
          </div>
          <p className="lede">A seed controls variation; structure and hard checks control validity. The same catalog, constraints, engine version and seed reproduce the same drink.</p>
        </div>
      </header>
      <section className="page-section design-section">
        <div className="container">
          <DesignBench
            archetypes={ARCHETYPES.map((item) => ({ id: item.id, name: item.name, description: item.description }))}
            ingredients={REFERENCE_INGREDIENTS.map((item) => ({ id: item.id, name: item.name, family: item.family }))}
            initialAvailable={initialAvailable}
          />
        </div>
      </section>
    </>
  );
}
