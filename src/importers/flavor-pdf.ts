import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { ImportIssueRecord, normalizeName, normalizeWhitespace, sha256, slugify, stableJson } from "./common";

const execFileAsync = promisify(execFile);

export interface FlavorFamilyDefinition {
  slug: string;
  name: string;
  headings: readonly string[];
}

export const FLAVOR_FAMILIES: readonly FlavorFamilyDefinition[] = [
  { slug: "roasted", name: "Roasted", headings: ["Chocolate", "Coffee", "Peanut"] },
  { slug: "meaty", name: "Meaty", headings: ["Chicken", "Pork", "Black Pudding", "Liver", "Beef", "Lamb"] },
  { slug: "cheesy", name: "Cheesy", headings: ["Goat Cheese", "Washed-rind Cheese", "Blue Cheese", "Hard Cheese", "Soft Cheese"] },
  { slug: "earthy", name: "Earthy", headings: ["Mushroom", "Eggplant", "Cumin", "Beet", "Potato", "Celery"] },
  { slug: "mustardy", name: "Mustardy", headings: ["Watercress", "Caper", "Horseradish"] },
  {
    slug: "sulfurous",
    name: "Sulfurous",
    headings: ["Onion", "Garlic", "Truffle", "Cabbage", "Rutabaga", "Cauliflower", "Broccoli", "Globe Artichoke", "Asparagus", "Egg"],
  },
  { slug: "marine", name: "Marine", headings: ["Shellfish", "White Fish", "Oyster", "Caviar", "Oily Fish"] },
  { slug: "brine-and-salt", name: "Brine & Salt", headings: ["Anchovy", "Smoked Fish", "Bacon", "Prosciutto", "Olive"] },
  {
    slug: "green-and-grassy",
    name: "Green & Grassy",
    headings: ["Saffron", "Anise", "Cucumber", "Dill", "Parsley", "Cilantro", "Avocado", "Pea", "Bell Pepper", "Chili"],
  },
  { slug: "spicy", name: "Spicy", headings: ["Basil", "Cinnamon", "Clove", "Nutmeg", "Parsnip"] },
  { slug: "woodland", name: "Woodland", headings: ["Carrot", "Butternut Squash", "Chestnut", "Walnut", "Hazelnut", "Almond"] },
  {
    slug: "fresh-fruity",
    name: "Fresh Fruity",
    headings: ["Cherry", "Watermelon", "Grape", "Rhubarb", "Tomato", "Strawberry", "Pineapple", "Apple", "Pear"],
  },
  { slug: "creamy-fruity", name: "Creamy Fruity", headings: ["Banana", "Melon", "Apricot", "Peach", "Coconut", "Mango"] },
  { slug: "citrusy", name: "Citrusy", headings: ["Orange", "Grapefruit", "Lime", "Lemon", "Ginger", "Cardamom"] },
  { slug: "berry-and-bush", name: "Berry & Bush", headings: ["Rosemary", "Sage", "Juniper", "Thyme", "Mint", "Black Currant", "Blackberry"] },
  {
    slug: "floral-fruity",
    name: "Floral Fruity",
    headings: ["Raspberry", "Fig", "Rose", "Blueberry", "Coriander Seed", "Vanilla", "White Chocolate"],
  },
] as const;

export interface FlavorHeadingDefinition {
  slug: string;
  name: string;
  normalizedName: string;
  familySlug: string;
  familyOrdinal: number;
  ordinal: number;
  isComposite: boolean;
}

export interface FlavorPairOccurrenceCandidate {
  physicalPage: number;
  printedPage?: string;
  headingRaw: string;
  isCrossReference: boolean;
  locatorFingerprint: string;
}

export interface FlavorPairCandidate {
  headingA: string;
  headingB: string;
  normalizedA: string;
  normalizedB: string;
  substantiveOccurrences: number;
  crossReferenceOccurrences: number;
  occurrences: FlavorPairOccurrenceCandidate[];
  status: "source_supported_unreviewed";
  subjective: true;
  sourceFingerprint: string;
}

export interface FlavorPdfParseResult {
  families: readonly FlavorFamilyDefinition[];
  headings: FlavorHeadingDefinition[];
  candidates: FlavorPairCandidate[];
  issues: ImportIssueRecord[];
  stats: {
    physicalPages: number;
    familyCount: number;
    headingCount: number;
    rawHeadingOccurrences: number;
    uniquePairCandidates: number;
    substantivePairCandidates: number;
    possiblePairs: number;
  };
}

export async function extractFlavorPdfText(
  pdfPath: string,
  options: { pdftotextCommand?: string; timeoutMs?: number } = {},
): Promise<string> {
  const command = options.pdftotextCommand ?? "pdftotext";
  let result: Awaited<ReturnType<typeof execFileAsync>>;
  try {
    result = await execFileAsync(command, ["-layout", "-enc", "UTF-8", pdfPath, "-"], {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      timeout: options.timeoutMs ?? 120_000,
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(`PDF text extractor not found (${command}); install Poppler or pass --pdftotext PATH`);
    }
    throw error;
  }
  const stdout = typeof result.stdout === "string" ? result.stdout : result.stdout.toString("utf8");
  if (!stdout.includes("\f")) {
    throw new Error("pdftotext output has no physical page separators; refusing unlocatable import");
  }
  return stdout;
}

export function flavorHeadingDefinitions(): FlavorHeadingDefinition[] {
  return FLAVOR_FAMILIES.flatMap((family, familyIndex) =>
    family.headings.map((name, index) => ({
      slug: slugify(name),
      name,
      normalizedName: normalizeName(name),
      familySlug: family.slug,
      familyOrdinal: familyIndex + 1,
      ordinal: index + 1,
      isComposite: ["Anise", "Cabbage", "Chocolate", "Hard Cheese", "Soft Cheese", "Shellfish", "White Fish", "Oily Fish"].includes(name),
    })),
  );
}

export function parseFlavorThesaurusText(
  text: string,
  options: { expectedPairCount?: number } = {},
): FlavorPdfParseResult {
  const headings = flavorHeadingDefinitions();
  if (FLAVOR_FAMILIES.length !== 16 || headings.length !== 99) {
    throw new Error(`Flavor taxonomy invariant failed: ${FLAVOR_FAMILIES.length} families / ${headings.length} headings`);
  }
  const headingNames = headings.map((heading) => heading.name).sort((a, b) => b.length - a.length);
  const rawPages = text.split("\f");
  const pages = rawPages.at(-1)?.trim() === "" ? rawPages.slice(0, -1) : rawPages;
  const candidates = new Map<string, FlavorPairCandidate>();
  const seenOccurrences = new Set<string>();
  let rawHeadingOccurrences = 0;

  for (const [pageIndex, page] of pages.entries()) {
    const printedPage = detectPrintedPage(page);
    for (const rawLine of page.split(/\r?\n/)) {
      const line = normalizeWhitespace(rawLine);
      if (!line) continue;
      const left = headingNames.find((name) => line.startsWith(`${name} & `));
      if (!left) continue;
      const right = headingNames.find((name) => line.startsWith(`${left} & ${name}`));
      if (!right || left === right) continue;
      const headingText = `${left} & ${right}`;
      const remainder = line.slice(headingText.length).trimStart();
      // Inline prose can begin with a cross-reference such as “Chocolate & Almond * and …”.
      // It is not a section heading and must not become a candidate occurrence.
      if (remainder.startsWith("*")) continue;
      const isCrossReference = /^See\b/i.test(remainder);
      rawHeadingOccurrences += 1;

      const ordered = [left, right].sort((a, b) => normalizeName(a).localeCompare(normalizeName(b)));
      const headingA = ordered[0]!;
      const headingB = ordered[1]!;
      const normalizedA = normalizeName(headingA);
      const normalizedB = normalizeName(headingB);
      const key = `${normalizedA}\0${normalizedB}`;
      const occurrenceKey = `${pageIndex + 1}\0${key}\0${isCrossReference ? "xref" : "entry"}`;
      if (seenOccurrences.has(occurrenceKey)) continue;
      seenOccurrences.add(occurrenceKey);
      const occurrence: FlavorPairOccurrenceCandidate = {
        physicalPage: pageIndex + 1,
        printedPage,
        headingRaw: headingText,
        isCrossReference,
        locatorFingerprint: sha256(occurrenceKey),
      };
      const current = candidates.get(key) ?? {
        headingA,
        headingB,
        normalizedA,
        normalizedB,
        substantiveOccurrences: 0,
        crossReferenceOccurrences: 0,
        occurrences: [],
        status: "source_supported_unreviewed" as const,
        subjective: true as const,
        sourceFingerprint: "",
      };
      current.occurrences.push(occurrence);
      if (isCrossReference) current.crossReferenceOccurrences += 1;
      else current.substantiveOccurrences += 1;
      candidates.set(key, current);
    }
  }

  const resultCandidates = [...candidates.values()]
    .map((candidate) => ({
      ...candidate,
      occurrences: candidate.occurrences.sort((a, b) => a.physicalPage - b.physicalPage),
      sourceFingerprint: sha256(
        stableJson({
          headingA: candidate.headingA,
          headingB: candidate.headingB,
          occurrences: candidate.occurrences.map(({ physicalPage, isCrossReference }) => ({ physicalPage, isCrossReference })),
        }),
      ),
    }))
    .sort((a, b) => a.normalizedA.localeCompare(b.normalizedA) || a.normalizedB.localeCompare(b.normalizedB));

  const issues: ImportIssueRecord[] = [];
  const expectedPairCount = options.expectedPairCount ?? 1_089;
  if (resultCandidates.length !== expectedPairCount) {
    issues.push({
      severity: "warning",
      code: "unexpected_flavor_pair_count",
      message: `Expected ${expectedPairCount} unordered pair candidates, parsed ${resultCandidates.length}`,
      details: { expected: expectedPairCount, actual: resultCandidates.length },
    });
  }
  const missingSubstantive = resultCandidates.filter((candidate) => candidate.substantiveOccurrences === 0);
  if (missingSubstantive.length) {
    issues.push({
      severity: "warning",
      code: "cross_reference_only_pairs",
      message: `${missingSubstantive.length} pairs have no substantive heading occurrence`,
      details: { pairs: missingSubstantive.map(({ headingA, headingB }) => [headingA, headingB]) },
    });
  }

  return {
    families: FLAVOR_FAMILIES,
    headings,
    candidates: resultCandidates,
    issues,
    stats: {
      physicalPages: pages.length,
      familyCount: FLAVOR_FAMILIES.length,
      headingCount: headings.length,
      rawHeadingOccurrences,
      uniquePairCandidates: resultCandidates.length,
      substantivePairCandidates: resultCandidates.filter((candidate) => candidate.substantiveOccurrences > 0).length,
      possiblePairs: (headings.length * (headings.length - 1)) / 2,
    },
  };
}

function detectPrintedPage(page: string): string | undefined {
  const lines = page.split(/\r?\n/).map(normalizeWhitespace).filter(Boolean);
  const edgeLines = [...lines.slice(0, 8), ...lines.slice(-8)];
  const numeric = edgeLines.find((line) => /^\d{1,3}$/.test(line));
  return numeric;
}
