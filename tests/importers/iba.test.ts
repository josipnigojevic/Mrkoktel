import { describe, expect, it } from "vitest";

import { RespectfulFetcher } from "../../src/importers/common";
import {
  assertIbaRobotsAllowsImport,
  normalizeIbaIngredientLine,
  parseIbaCocktailHtml,
  parseIbaIndexHtml,
  robotsAllowsPath,
} from "../../src/importers/iba";

const indexFixture = `<!doctype html>
<html><head><link rel="canonical" href="https://iba-world.com/cocktails/all-cocktails/"></head><body>
  <div class="iba-cocktails-container">
    <div class="cocktail cocktail-205"><a href="https://iba-world.com/iba-cocktail/daiquiri/">
      <picture><img src="https://iba-world.com/media/daiquiri.webp"></picture>
      <div class="cocktail-content"><h2>Daiquiri</h2><div class="cocktail-category">The unforgettables</div><div class="cocktail-views">258.7K views</div></div>
    </a></div>
    <div class="cocktail cocktail-266"><a href="/iba-cocktail/bees-knees/">
      <h2>Bee’s Knees</h2><div class="cocktail-category">New Era</div>
    </a></div>
  </div>
  <div class="iba-cocktails-pagination"><a class="page-numbers" href="/cocktails/all-cocktails/page/2/">2</a></div>
</body></html>`;

const detailFixture = `<!doctype html>
<html><head><link rel="canonical" href="https://iba-world.com/iba-cocktail/daiquiri/"></head><body>
<main id="content" class="site-main post-205 iba-cocktail type-iba-cocktail cocktail-category-the-unforgettables">
  <h1>Daiquiri</h1>
  <a class="taxonomy cocktail-category" href="/cocktail-category/the-unforgettables/">The unforgettables</a>
  <img src="https://iba-world.com/wp-content/iba-cocktail-the-unforgettables-daiquiri.webp">
  <section class="iba-cocktail-views-and-likes"><span>258724 views</span><a href="https://www.youtube.com/watch?v=abc">Play Video</a></section>
  <div class="elementor-widget"><h4>Ingredients</h4></div>
  <div class="elementor-widget"><div class="elementor-shortcode"><ul>
    <li>60 ml White Cuban Ron</li><li>20 ml Fresh Lime Juice</li><li>2 Bar Spoons Superfine Sugar</li>
  </ul></div></div>
  <div class="elementor-widget"><h4>Method</h4></div>
  <div class="elementor-widget"><p>Stir well to dissolve the sugar.</p><p>Add ice and shake. Strain into a chilled cocktail glass.</p></div>
  <div class="elementor-widget"><h4>Garnish</h4></div>
  <div class="elementor-widget"><p>N/A</p></div>
  <section><h5>MOST VIEWED COCKTAILS</h5><div class="iba-cocktails-container"><div class="cocktail"><a href="/iba-cocktail/americano/"><h2>Americano</h2></a></div></div></section>
</main></body></html>`;

describe("IBA index parser", () => {
  it("discovers only index cards and canonical pagination", () => {
    const parsed = parseIbaIndexHtml(indexFixture);
    expect(parsed.cards).toHaveLength(2);
    expect(parsed.cards[0]).toMatchObject({
      name: "Daiquiri",
      normalizedName: "daiquiri",
      category: "the_unforgettables",
      wordpressPostId: 205,
    });
    expect(parsed.cards[1]?.url).toBe("https://iba-world.com/iba-cocktail/bees-knees/");
    expect(parsed.paginationUrls).toEqual(["https://iba-world.com/cocktails/all-cocktails/page/2/"]);
    expect(parsed.issues).toEqual([]);
  });
});

describe("IBA detail parser", () => {
  it("anchors sections by headings and excludes recommendation cards", () => {
    const parsed = parseIbaCocktailHtml(detailFixture, "https://iba-world.com/iba-cocktail/daiquiri/");
    expect(parsed.name).toBe("Daiquiri");
    expect(parsed.category).toBe("the_unforgettables");
    expect(parsed.ingredients).toHaveLength(3);
    expect(parsed.ingredients[0]).toMatchObject({ ingredientRaw: "White Cuban Ron", amountMl: 60, unitNormalized: "ml" });
    expect(parsed.methodParagraphs).toEqual([
      "Stir well to dissolve the sugar.",
      "Add ice and shake. Strain into a chilled cocktail glass.",
    ]);
    expect(parsed.garnishRaw).toBe("N/A");
    expect(parsed.views).toBe(258724);
    expect(parsed.videoUrl).toBe("https://www.youtube.com/watch?v=abc");
    expect(parsed.formulationFingerprint).toMatch(/^[a-f0-9]{64}$/);
  });

  it("reports missing semantic sections rather than silently accepting a page", () => {
    const parsed = parseIbaCocktailHtml("<main id='content'><h1>Empty</h1></main>", "https://iba-world.com/iba-cocktail/empty/");
    expect(parsed.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(["unknown_iba_category", "missing_ingredients", "missing_method", "missing_garnish"]),
    );
    expect(parsed.reviewStatus).toBe("needs_review");
  });
});

describe("IBA ingredient normalization", () => {
  it.each([
    ["22.5 ml Fresh Lime Juice", { quantityKind: "exact", quantityMin: 22.5, amountMl: 22.5, ingredientRaw: "Fresh Lime Juice" }],
    ["3 to 4 pcs Pineapple Chunks", { quantityKind: "range", quantityMin: 3, quantityMax: 4, unitNormalized: "piece" }],
    ["2-3 quarter size sliced fresh ginger", { quantityKind: "range", quantityMin: 2, quantityMax: 3, ingredientRaw: "quarter size sliced fresh ginger" }],
    ["Few Dashes Plain Water", { quantityKind: "unspecified", unitNormalized: "dash", ingredientRaw: "Plain Water" }],
    ["15 ml Simple Syrup (Optional)", { optional: true, ingredientRaw: "Simple Syrup", amountMl: 15 }],
    ["Soda Water", { quantityKind: "unspecified", ingredientRaw: "Soda Water", reviewStatus: "needs_review" }],
  ])("retains and safely parses %s", (source, expected) => {
    expect(normalizeIbaIngredientLine(source)).toMatchObject(expected);
  });

  it("does not invent an ml value for dashes or bar spoons", () => {
    expect(normalizeIbaIngredientLine("2 Dashes Orange Bitters").amountMl).toBeUndefined();
    expect(normalizeIbaIngredientLine("1 Bar Spoon Maraschino").amountMl).toBeUndefined();
  });
});

describe("respectful access controls", () => {
  const robots = "User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\n";

  it("honors longest-match robots rules", () => {
    expect(robotsAllowsPath(robots, "MrKoktel-IBA-Importer", "/cocktails/all-cocktails/")).toBe(true);
    expect(robotsAllowsPath(robots, "MrKoktel-IBA-Importer", "/wp-admin/edit.php")).toBe(false);
    expect(robotsAllowsPath(robots, "MrKoktel-IBA-Importer", "/wp-admin/admin-ajax.php")).toBe(true);
    expect(() => assertIbaRobotsAllowsImport(robots)).not.toThrow();
  });

  it("rejects protocols, credentials, ports, and hosts outside the allowlist", () => {
    const fetcher = new RespectfulFetcher({ allowedHosts: ["iba-world.com"], userAgent: "MrKoktel-Test/1" });
    expect(() => fetcher.assertAllowedUrl("http://iba-world.com/cocktails/")).toThrow(/HTTPS/);
    expect(() => fetcher.assertAllowedUrl("https://example.com/cocktails/")).toThrow(/allowlisted/);
    expect(() => fetcher.assertAllowedUrl("https://user:secret@iba-world.com/cocktails/")).toThrow(/Credential/);
    expect(() => fetcher.assertAllowedUrl("https://iba-world.com:8443/cocktails/")).toThrow(/port/);
  });
});

