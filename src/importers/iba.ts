import * as cheerio from "cheerio";

import {
  FetchTextResult,
  ImportIssueRecord,
  normalizeName,
  normalizeWhitespace,
  RespectfulFetcher,
  sha256,
  stableJson,
} from "./common";

export const IBA_INDEX_URL = "https://iba-world.com/cocktails/all-cocktails/";
export const IBA_ALLOWED_HOSTS = ["iba-world.com", "www.iba-world.com"] as const;
export const IBA_IMPORTER_VERSION = "iba-html-v1";

export type IbaCategory = "the_unforgettables" | "contemporary_classics" | "new_era" | "other";
export type QuantityKind = "exact" | "range" | "count" | "to_taste" | "top_up" | "unspecified";

export interface IbaIndexCard {
  name: string;
  normalizedName: string;
  url: string;
  category: IbaCategory;
  categoryRaw: string;
  imageUrl?: string;
  viewsRaw?: string;
  wordpressPostId?: number;
}

export interface IbaIndexPage {
  pageUrl: string;
  canonicalUrl: string;
  cards: IbaIndexCard[];
  paginationUrls: string[];
  issues: ImportIssueRecord[];
}

export interface IbaIngredientLine {
  ordinal: number;
  sourceLineRaw: string;
  ingredientRaw: string;
  ingredientNormalized: string;
  quantityKind: QuantityKind;
  quantityMin?: number;
  quantityMax?: number;
  unitRaw?: string;
  unitNormalized?: string;
  amountMl?: number;
  optional: boolean;
  preparationNote?: string;
  reviewStatus: "needs_review" | "approved";
  issues: ImportIssueRecord[];
}

export interface IbaCocktailDetail {
  sourceUrl: string;
  canonicalUrl: string;
  name: string;
  normalizedName: string;
  slug: string;
  category: IbaCategory;
  categoryRaw: string;
  ingredients: IbaIngredientLine[];
  methodRaw: string;
  methodParagraphs: string[];
  garnishRaw: string;
  imageUrl?: string;
  videoUrl?: string;
  views?: number;
  wordpressPostId?: number;
  sourceHtmlSha256: string;
  formulationFingerprint: string;
  reviewStatus: "needs_review" | "approved";
  issues: ImportIssueRecord[];
}

export interface IbaCrawlReport {
  indexPages: number;
  discovered: number;
  parsed: number;
  duplicateUrls: number;
  categoryCounts: Record<IbaCategory, number>;
  cocktails: IbaCocktailDetail[];
  issues: ImportIssueRecord[];
}

export function assertIbaRobotsAllowsImport(robotsText: string): void {
  for (const pathname of ["/cocktails/all-cocktails/", "/iba-cocktail/daiquiri/"]) {
    if (!robotsAllowsPath(robotsText, "MrKoktel-IBA-Importer", pathname)) {
      throw new Error(`IBA robots.txt disallows importer path ${pathname}`);
    }
  }
}

export function robotsAllowsPath(robotsText: string, userAgent: string, pathname: string): boolean {
  const groups: Array<{ agents: string[]; rules: Array<{ allow: boolean; path: string }> }> = [];
  let current: (typeof groups)[number] | undefined;
  let sawRule = false;
  for (const rawLine of robotsText.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const separator = line.indexOf(":");
    if (separator < 0) continue;
    const directive = line.slice(0, separator).trim().toLocaleLowerCase("en");
    const value = line.slice(separator + 1).trim();
    if (directive === "user-agent") {
      if (!current || sawRule) {
        current = { agents: [], rules: [] };
        groups.push(current);
        sawRule = false;
      }
      current.agents.push(value.toLocaleLowerCase("en"));
    } else if ((directive === "allow" || directive === "disallow") && current) {
      sawRule = true;
      if (value) current.rules.push({ allow: directive === "allow", path: value });
    }
  }
  const normalizedAgent = userAgent.toLocaleLowerCase("en");
  const matching = groups.filter((group) => group.agents.some((agent) => agent === "*" || normalizedAgent.includes(agent)));
  const rules = matching.flatMap((group) => group.rules).filter((rule) => pathname.startsWith(rule.path));
  if (!rules.length) return true;
  rules.sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return rules[0]!.allow;
}

export function normalizeIbaCategory(rawValue: string): IbaCategory {
  const value = normalizeName(rawValue.replace(/\bviews?\b.*$/i, ""));
  if (value === "the unforgettables" || value === "unforgettables") return "the_unforgettables";
  if (value === "contemporary classics" || value === "the contemporary" || value === "classics") {
    return "contemporary_classics";
  }
  if (value === "new era" || value === "the new era") return "new_era";
  return "other";
}

export function parseIbaIndexHtml(html: string, pageUrl = IBA_INDEX_URL): IbaIndexPage {
  const $ = cheerio.load(html);
  const issues: ImportIssueRecord[] = [];
  const canonicalUrl = canonicalFromDocument($, pageUrl);
  const cards: IbaIndexCard[] = [];

  $(".iba-cocktails-container > .cocktail > a").each((_, anchor) => {
    const element = $(anchor);
    const name = normalizeWhitespace(element.find("h2").first().text());
    const href = element.attr("href");
    if (!name || !href) {
      issues.push({ severity: "error", code: "malformed_index_card", message: "Cocktail card is missing a title or URL" });
      return;
    }
    const url = canonicalizeIbaCocktailUrl(href, pageUrl);
    if (!url) {
      issues.push({ severity: "warning", code: "unexpected_card_url", message: "Ignored non-IBA cocktail card URL", rawValue: href });
      return;
    }
    const categoryRaw = cleanCategoryText(element.find(".cocktail-category").first().text());
    const category = normalizeIbaCategory(categoryRaw);
    if (category === "other") {
      issues.push({ severity: "warning", code: "unknown_iba_category", field: "category", message: "Unknown IBA category", rawValue: categoryRaw });
    }
    const postClass = element.parent().attr("class") ?? "";
    const postIdMatch = postClass.match(/(?:^|\s)cocktail-(\d+)(?:\s|$)/);
    cards.push({
      name,
      normalizedName: normalizeName(name),
      url,
      category,
      categoryRaw,
      imageUrl: safeHttpsUrl(element.find("img").first().attr("src"), pageUrl),
      viewsRaw: normalizeWhitespace(element.find(".cocktail-views").first().text()) || undefined,
      wordpressPostId: postIdMatch ? Number(postIdMatch[1]) : undefined,
    });
  });

  if (cards.length === 0) {
    issues.push({ severity: "error", code: "no_index_cards", message: "No IBA cocktail cards were found" });
  }

  const paginationUrls = unique(
    $(".iba-cocktails-pagination a.page-numbers")
      .map((_, anchor) => canonicalizeIbaIndexUrl($(anchor).attr("href"), pageUrl))
      .get()
      .filter((value): value is string => Boolean(value)),
  ).sort(comparePaginationUrls);

  return { pageUrl, canonicalUrl, cards, paginationUrls, issues };
}

export function parseIbaCocktailHtml(html: string, sourceUrl: string): IbaCocktailDetail {
  const $ = cheerio.load(html);
  const main = $("main.type-iba-cocktail, main#content").first();
  const scope = main.length > 0 ? main : $("body").first();
  const sectionDocument = cheerio.load($.html(scope));
  const issues: ImportIssueRecord[] = [];
  const canonicalCandidate = canonicalFromDocument($, sourceUrl);
  const canonicalUrl = canonicalizeIbaCocktailUrl(canonicalCandidate, sourceUrl) ?? canonicalizeIbaCocktailUrl(sourceUrl, sourceUrl) ?? sourceUrl;
  if (!canonicalizeIbaCocktailUrl(canonicalCandidate, sourceUrl)) {
    issues.push({
      severity: "warning",
      code: "invalid_canonical_url",
      field: "canonicalUrl",
      message: "Canonical URL was missing or outside the expected IBA cocktail route",
      rawValue: canonicalCandidate,
    });
  }
  const name = normalizeWhitespace(scope.find("h1").first().text());
  if (!name) issues.push({ severity: "error", code: "missing_title", field: "name", message: "Cocktail title was not found" });

  const categoryRaw = cleanCategoryText(scope.find("a.taxonomy.cocktail-category").first().text());
  const category = normalizeIbaCategory(categoryRaw);
  if (category === "other") {
    issues.push({ severity: "warning", code: "unknown_iba_category", field: "category", message: "Unknown or missing IBA category", rawValue: categoryRaw });
  }

  const ingredientRows = extractSectionItems(sectionDocument, "Ingredients");
  const ingredients = ingredientRows.map((line, index) => normalizeIbaIngredientLine(line, index + 1));
  if (ingredients.length === 0) {
    issues.push({ severity: "error", code: "missing_ingredients", field: "ingredients", message: "Ingredient section is empty or missing" });
  }
  const methodParagraphs = extractSectionParagraphs(sectionDocument, "Method");
  const methodRaw = methodParagraphs.join("\n\n");
  if (!methodRaw) issues.push({ severity: "error", code: "missing_method", field: "method", message: "Method section is empty or missing" });
  const garnishParagraphs = extractSectionParagraphs(sectionDocument, "Garnish");
  const garnishRaw = garnishParagraphs.join("\n\n");
  if (!garnishRaw) issues.push({ severity: "warning", code: "missing_garnish", field: "garnish", message: "Garnish section is empty or missing" });

  for (const ingredient of ingredients) issues.push(...ingredient.issues);
  const sourceHtmlSha256 = sha256(html);
  const formulationPayload = {
    canonicalUrl,
    name,
    category,
    ingredients: ingredients.map((ingredient) => ({
      ordinal: ingredient.ordinal,
      sourceLineRaw: ingredient.sourceLineRaw,
      ingredientRaw: ingredient.ingredientRaw,
      ingredientNormalized: ingredient.ingredientNormalized,
      quantityKind: ingredient.quantityKind,
      quantityMin: ingredient.quantityMin,
      quantityMax: ingredient.quantityMax,
      unitRaw: ingredient.unitRaw,
      unitNormalized: ingredient.unitNormalized,
      amountMl: ingredient.amountMl,
      optional: ingredient.optional,
      preparationNote: ingredient.preparationNote,
      reviewStatus: ingredient.reviewStatus,
    })),
    methodRaw,
    garnishRaw,
  };
  const formulationFingerprint = sha256(stableJson(formulationPayload));
  const postClass = scope.attr("class") ?? "";
  const postIdMatch = postClass.match(/(?:^|\s)post-(\d+)(?:\s|$)/);
  const viewText = normalizeWhitespace(scope.find(".iba-cocktail-views-and-likes").first().text());
  const viewMatch = viewText.match(/([\d,]+)\s+views?/i);
  const slug = new URL(canonicalUrl).pathname.split("/").filter(Boolean).at(-1) ?? normalizeName(name).replace(/\s+/g, "-");

  return {
    sourceUrl,
    canonicalUrl,
    name,
    normalizedName: normalizeName(name),
    slug,
    category,
    categoryRaw,
    ingredients,
    methodRaw,
    methodParagraphs,
    garnishRaw,
    imageUrl: safeHttpsUrl(scope.find('img[src*="iba-cocktail-"]').first().attr("src"), sourceUrl),
    videoUrl: safeHttpsUrl(scope.find('a:contains("Play Video")').first().attr("href"), sourceUrl),
    views: viewMatch ? Number(viewMatch[1]!.replace(/,/g, "")) : undefined,
    wordpressPostId: postIdMatch ? Number(postIdMatch[1]) : undefined,
    sourceHtmlSha256,
    formulationFingerprint,
    reviewStatus: issues.some((issue) => issue.severity !== "info") ? "needs_review" : "approved",
    issues,
  };
}

export function normalizeIbaIngredientLine(rawLine: string, ordinal = 1): IbaIngredientLine {
  const sourceLineRaw = normalizeWhitespace(rawLine);
  const issues: ImportIssueRecord[] = [];
  let working = sourceLineRaw;
  const optional = /\(\s*optional\s*\)|\boptional\b/i.test(working);
  working = normalizeWhitespace(working.replace(/\(\s*optional\s*\)/gi, "").replace(/\boptional\b\.?$/i, ""));

  let quantityKind: QuantityKind = "unspecified";
  let quantityMin: number | undefined;
  let quantityMax: number | undefined;
  let unitRaw: string | undefined;
  let unitNormalized: string | undefined;
  let ingredientRaw = working;

  const range = working.match(/^(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s+(.+)$/i);
  const exact = working.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  const vague = working.match(/^(few|some)\s+(.+)$/i);
  const topUp = working.match(/^(?:top(?:\s+up)?|fill)\s+(?:with\s+)?(.+)$/i);

  if (range) {
    quantityKind = "range";
    quantityMin = Number(range[1]);
    quantityMax = Number(range[2]);
    ({ unitRaw, unitNormalized, ingredientRaw } = splitUnitAndIngredient(range[3]!));
  } else if (exact) {
    quantityMin = Number(exact[1]);
    quantityMax = quantityMin;
    quantityKind = "exact";
    ({ unitRaw, unitNormalized, ingredientRaw } = splitUnitAndIngredient(exact[2]!));
    if (unitNormalized === "piece") quantityKind = "count";
  } else if (vague) {
    quantityKind = "unspecified";
    ({ unitRaw, unitNormalized, ingredientRaw } = splitUnitAndIngredient(vague[2]!));
    issues.push({ severity: "warning", code: "vague_quantity", field: "quantity", message: "Quantity is qualitative", rawValue: vague[1] });
  } else if (topUp) {
    quantityKind = "top_up";
    ingredientRaw = topUp[1]!;
  } else if (/\bto taste\b/i.test(working)) {
    quantityKind = "to_taste";
    ingredientRaw = normalizeWhitespace(working.replace(/\bto taste\b/gi, ""));
  } else {
    issues.push({ severity: "warning", code: "unparsed_quantity", field: "quantity", message: "No structured quantity was recognized", rawValue: sourceLineRaw });
  }

  if ((range || exact) && !unitNormalized) {
    unitNormalized = "piece";
    if (quantityKind === "exact") quantityKind = "count";
    issues.push({
      severity: "warning",
      code: "implicit_count_unit",
      field: "unit",
      message: "A numeric quantity without an explicit unit is treated as a count",
      rawValue: sourceLineRaw,
    });
  }

  if (!ingredientRaw && unitRaw && /sugar cubes?/i.test(unitRaw)) ingredientRaw = "Sugar";
  ingredientRaw = normalizeWhitespace(ingredientRaw.replace(/^of\s+/i, ""));
  const ingredientNormalized = normalizeName(ingredientRaw);
  if (!ingredientNormalized) {
    issues.push({ severity: "error", code: "missing_ingredient_name", field: "ingredient", message: "Ingredient name could not be parsed", rawValue: sourceLineRaw });
  }
  if (unitRaw && !unitNormalized) {
    issues.push({ severity: "warning", code: "unknown_unit", field: "unit", message: "Unit was not normalized", rawValue: unitRaw });
  }
  const amountMl = quantityMin !== undefined && quantityMin === quantityMax ? toMilliliters(quantityMin, unitNormalized) : undefined;
  if (unitNormalized && amountMl === undefined && ["dash", "drop", "barspoon", "piece"].includes(unitNormalized)) {
    issues.push({ severity: "info", code: "non_volumetric_unit", field: "unit", message: "Unit is retained without an assumed millilitre conversion", rawValue: unitRaw });
  }

  return {
    ordinal,
    sourceLineRaw,
    ingredientRaw,
    ingredientNormalized,
    quantityKind,
    quantityMin,
    quantityMax,
    unitRaw,
    unitNormalized,
    amountMl,
    optional,
    reviewStatus: issues.some((issue) => issue.severity === "warning" || issue.severity === "error") ? "needs_review" : "approved",
    issues,
  };
}

export async function crawlIbaLibrary(options: {
  fetcher: RespectfulFetcher;
  startUrl?: string;
  maxPages?: number;
  expectedCount?: number;
  onFetch?: (result: FetchTextResult) => Promise<void> | void;
}): Promise<IbaCrawlReport> {
  const startUrl = options.startUrl ?? IBA_INDEX_URL;
  const maxPages = Math.max(1, Math.min(options.maxPages ?? 20, 50));
  const queue = [startUrl];
  const seenPages = new Set<string>();
  const cardsByUrl = new Map<string, IbaIndexCard>();
  const issues: ImportIssueRecord[] = [];
  let duplicateUrls = 0;

  while (queue.length > 0 && seenPages.size < maxPages) {
    const pageUrl = queue.shift()!;
    if (seenPages.has(pageUrl)) continue;
    seenPages.add(pageUrl);
    const response = await options.fetcher.fetchText(pageUrl);
    await options.onFetch?.(response);
    const parsed = parseIbaIndexHtml(response.text, response.finalUrl);
    issues.push(...parsed.issues);
    for (const card of parsed.cards) {
      const existing = cardsByUrl.get(card.url);
      if (existing) duplicateUrls += 1;
      if (existing && (existing.name !== card.name || existing.category !== card.category)) {
        issues.push({ severity: "warning", code: "conflicting_index_card", message: "Duplicate URL has conflicting index metadata", rawValue: card.url });
      }
      cardsByUrl.set(card.url, existing ?? card);
    }
    for (const paginationUrl of parsed.paginationUrls) if (!seenPages.has(paginationUrl)) queue.push(paginationUrl);
  }

  const cocktails: IbaCocktailDetail[] = [];
  for (const card of [...cardsByUrl.values()].sort((a, b) => a.url.localeCompare(b.url))) {
    try {
      const response = await options.fetcher.fetchText(card.url);
      await options.onFetch?.(response);
      const detail = parseIbaCocktailHtml(response.text, response.finalUrl);
      if (detail.category !== card.category) {
        detail.issues.push({
          severity: "warning",
          code: "category_mismatch",
          field: "category",
          message: `Index category ${card.category} differs from detail category ${detail.category}`,
        });
        detail.reviewStatus = "needs_review";
      }
      cocktails.push(detail);
    } catch (error) {
      issues.push({ severity: "error", code: "detail_fetch_failed", message: error instanceof Error ? error.message : String(error), rawValue: card.url });
    }
  }

  const expectedCount = options.expectedCount ?? 102;
  if (cardsByUrl.size !== expectedCount) {
    issues.push({ severity: "warning", code: "unexpected_cocktail_count", message: `Expected ${expectedCount} cocktails, discovered ${cardsByUrl.size}` });
  }
  const categoryCounts: Record<IbaCategory, number> = {
    the_unforgettables: 0,
    contemporary_classics: 0,
    new_era: 0,
    other: 0,
  };
  for (const card of cardsByUrl.values()) categoryCounts[card.category] += 1;
  for (const category of ["the_unforgettables", "contemporary_classics", "new_era"] as const) {
    if (expectedCount === 102 && categoryCounts[category] !== 34) {
      issues.push({
        severity: "warning",
        code: "unexpected_category_count",
        field: "category",
        message: `Expected 34 ${category} cocktails, discovered ${categoryCounts[category]}`,
      });
    }
  }

  return {
    indexPages: seenPages.size,
    discovered: cardsByUrl.size,
    parsed: cocktails.length,
    duplicateUrls,
    categoryCounts,
    cocktails,
    issues,
  };
}

function splitUnitAndIngredient(value: string): { unitRaw?: string; unitNormalized?: string; ingredientRaw: string } {
  const cleaned = normalizeWhitespace(value);
  const units: Array<[RegExp, string]> = [
    [/^(millilit(?:er|re)s?|ml)\b\s*/i, "ml"],
    [/^(centilit(?:er|re)s?|cl)\b\s*/i, "cl"],
    [/^(fluid ounces?|fl\.?\s*oz\.?|ounces?|oz)\b\s*/i, "oz"],
    [/^(bar\s*spoons?|barspoons?)\b\s*/i, "barspoon"],
    [/^(tea\s*spoons?|teaspoons?|tsp\.?)\b\s*/i, "teaspoon"],
    [/^(table\s*spoons?|tablespoons?|tbsp\.?)\b\s*/i, "tablespoon"],
    [/^(dashes?)\b\s*/i, "dash"],
    [/^(drops?)\b\s*/i, "drop"],
    [/^(pieces?|pcs?)\b\s*/i, "piece"],
    [/^(slices?|sprigs?|leaves|chunks?)\b\s*/i, "piece"],
    [/^(sugar\s*cubes?)\b\s*/i, "piece"],
    [/^(grams?|g)\b\s*/i, "gram"],
  ];
  for (const [pattern, unitNormalized] of units) {
    const match = cleaned.match(pattern);
    if (!match) continue;
    return { unitRaw: normalizeWhitespace(match[1]!), unitNormalized, ingredientRaw: cleaned.slice(match[0].length) };
  }
  return { ingredientRaw: cleaned };
}

function toMilliliters(amount: number, unit?: string): number | undefined {
  if (unit === "ml") return amount;
  if (unit === "cl") return amount * 10;
  if (unit === "oz") return Number((amount * 29.5735).toFixed(4));
  if (unit === "teaspoon") return amount * 5;
  if (unit === "tablespoon") return amount * 15;
  return undefined;
}

function extractSectionItems($: cheerio.CheerioAPI, label: string): string[] {
  const container = sectionContentContainer($, label);
  if (!container) return [];
  const listItems = container.find("li").map((_, item) => normalizeWhitespace($(item).text())).get().filter(Boolean);
  if (listItems.length > 0) return listItems;
  return container.find("p").map((_, item) => normalizeWhitespace($(item).text())).get().filter(Boolean);
}

function extractSectionParagraphs($: cheerio.CheerioAPI, label: string): string[] {
  const container = sectionContentContainer($, label);
  if (!container) return [];
  const paragraphs = container.find("p").map((_, item) => normalizeWhitespace($(item).text())).get().filter(Boolean);
  if (paragraphs.length > 0) return paragraphs;
  const text = normalizeWhitespace(container.text());
  return text ? [text] : [];
}

function sectionContentContainer(
  $: cheerio.CheerioAPI,
  label: string,
) {
  const heading = $("h1,h2,h3,h4,h5,h6")
    .filter((_, element) => normalizeWhitespace($(element).text()).toLocaleLowerCase("en") === label.toLocaleLowerCase("en"))
    .first();
  if (!heading.length) return undefined;
  const widget = heading.closest(".elementor-widget");
  if (widget.length) {
    let sibling = widget.next();
    while (sibling.length) {
      if (sibling.find("h1,h2,h3,h4,h5,h6").length) break;
      if (sibling.find("li,p").length || normalizeWhitespace(sibling.text())) return sibling;
      sibling = sibling.next();
    }
  }
  const simple = heading.next();
  return simple.length ? simple : undefined;
}

function canonicalFromDocument($: cheerio.CheerioAPI, fallback: string): string {
  const raw = $("link[rel='canonical']").attr("href") ?? fallback;
  const url = new URL(raw, fallback);
  url.hash = "";
  return url.href;
}

function canonicalizeIbaCocktailUrl(raw: string | undefined, base: string): string | undefined {
  if (!raw) return undefined;
  try {
    const url = new URL(raw, base);
    if (!IBA_ALLOWED_HOSTS.includes(url.hostname as (typeof IBA_ALLOWED_HOSTS)[number])) return undefined;
    if (!/^\/iba-cocktail\/[^/]+\/$/.test(url.pathname)) return undefined;
    url.protocol = "https:";
    url.hostname = "iba-world.com";
    url.hash = "";
    url.search = "";
    return url.href;
  } catch {
    return undefined;
  }
}

function canonicalizeIbaIndexUrl(raw: string | undefined, base: string): string | undefined {
  if (!raw) return undefined;
  try {
    const url = new URL(raw, base);
    if (!IBA_ALLOWED_HOSTS.includes(url.hostname as (typeof IBA_ALLOWED_HOSTS)[number])) return undefined;
    if (!/^\/cocktails\/all-cocktails\/(?:page\/\d+\/)?$/.test(url.pathname)) return undefined;
    url.protocol = "https:";
    url.hostname = "iba-world.com";
    url.hash = "";
    url.search = "";
    return url.href;
  } catch {
    return undefined;
  }
}

function safeHttpsUrl(raw: string | undefined, base: string): string | undefined {
  if (!raw) return undefined;
  try {
    const url = new URL(raw, base);
    return url.protocol === "https:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function cleanCategoryText(value: string): string {
  return normalizeWhitespace(value.replace(/[\u{f000}-\u{ffff}]/gu, "").replace(/^\W+/, ""));
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

function comparePaginationUrls(a: string, b: string): number {
  const page = (value: string) => Number(new URL(value).pathname.match(/\/page\/(\d+)\//)?.[1] ?? "1");
  return page(a) - page(b);
}
