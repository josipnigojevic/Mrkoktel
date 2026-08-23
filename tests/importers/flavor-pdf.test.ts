import { describe, expect, it } from "vitest";

import {
  FLAVOR_FAMILIES,
  flavorHeadingDefinitions,
  parseFlavorThesaurusText,
} from "../../src/importers/flavor-pdf";

describe("Flavor Thesaurus taxonomy", () => {
  it("defines the source's 16 families and 99 headings without conflating them with application ingredients", () => {
    expect(FLAVOR_FAMILIES).toHaveLength(16);
    const headings = flavorHeadingDefinitions();
    expect(headings).toHaveLength(99);
    expect(new Set(headings.map((heading) => heading.normalizedName)).size).toBe(99);
    expect(FLAVOR_FAMILIES.map((family) => family.name)).toEqual([
      "Roasted",
      "Meaty",
      "Cheesy",
      "Earthy",
      "Mustardy",
      "Sulfurous",
      "Marine",
      "Brine & Salt",
      "Green & Grassy",
      "Spicy",
      "Woodland",
      "Fresh Fruity",
      "Creamy Fruity",
      "Citrusy",
      "Berry & Bush",
      "Floral Fruity",
    ]);
  });
});

describe("Flavor Thesaurus pair parser", () => {
  it("canonicalizes unordered pairs, retains page locators, and stores no source prose", () => {
    const text = [
      "12\nChocolate & Almond What does parental guilt taste like?\nChocolate & Coffee A long copyrighted paragraph.",
      "278\nAlmond & Chocolate See Chocolate & Almond, *.\nChocolate & Almond * and you might call it something.",
    ].join("\f") + "\f";
    const parsed = parseFlavorThesaurusText(text, { expectedPairCount: 2 });
    expect(parsed.stats.physicalPages).toBe(2);
    expect(parsed.candidates).toHaveLength(2);
    const pair = parsed.candidates.find((candidate) => candidate.headingA === "Almond" && candidate.headingB === "Chocolate");
    expect(pair).toMatchObject({ substantiveOccurrences: 1, crossReferenceOccurrences: 1, status: "source_supported_unreviewed" });
    expect(pair?.occurrences.map((occurrence) => occurrence.physicalPage)).toEqual([1, 2]);
    expect(pair?.occurrences.map((occurrence) => occurrence.headingRaw)).toEqual(["Chocolate & Almond", "Almond & Chocolate"]);
    expect(JSON.stringify(parsed.candidates)).not.toContain("parental guilt");
    expect(JSON.stringify(parsed.candidates)).not.toContain("copyrighted paragraph");
  });

  it("deduplicates repeated extraction artifacts on the same physical page", () => {
    const parsed = parseFlavorThesaurusText("Chocolate & Coffee text\nChocolate & Coffee duplicate OCR layer\f", {
      expectedPairCount: 1,
    });
    expect(parsed.candidates).toHaveLength(1);
    expect(parsed.candidates[0]?.occurrences).toHaveLength(1);
    expect(parsed.candidates[0]?.substantiveOccurrences).toBe(1);
  });

  it("raises a review issue when source-layout drift changes the expected candidate count", () => {
    const parsed = parseFlavorThesaurusText("Chocolate & Coffee text\f", { expectedPairCount: 1089 });
    expect(parsed.issues).toEqual([expect.objectContaining({ code: "unexpected_flavor_pair_count", severity: "warning" })]);
  });
});

