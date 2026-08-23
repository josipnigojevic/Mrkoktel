# Data, sources, and review

## Governing rules

Every externally sourced fact must be able to point to a source and locator. Raw source material and normalized application knowledge are separate. Unknown values remain `null`; they are never replaced with an attractive guess. Conflicting history is represented as separate cited claims with explicit certainty. Source prose, recipes outside factual formulation structure, and unlicensed imagery are not republished.

Checked-in starter data is schema-validated and carries source identifiers. Externally sourced claims point to their named source records. Ranges attributed to `seed-methodology` are explicitly internal category priors: they carry heuristic/category basis and confidence, are not presented as independently verified measurements, and must not be generalized to every brand or batch.

## IBA importer

The importer accepts only HTTPS pages on the allowlisted official IBA host. Before crawling it fetches and checks `robots.txt`. Its user agent identifies the importer; requests are serialized with a configurable minimum delay, timeout, bounded retry, and optional content cache.

Discovery begins at the official All Cocktails index and follows its pagination. At the 2026-08-23 inspection the public cards exposed 102 unique cocktail pages: 34 The Unforgettables, 34 Contemporary Classics, and 34 New Era. The separate IBA homepage advertised a 101-cocktail 2026 book, so `102` is an observed importer expectation, not a permanent truth. Count/category drift creates a review issue.

Detail parsing anchors to visible section headings rather than volatile WordPress/Elementor IDs. It preserves the raw ingredient line before attempting to parse amount, unit, ingredient name, and annotation. Exact, count, top-up, to-taste, and unspecified quantities remain distinct. Alias resolution never silently invents an ingredient.

Dry run and inspect:

```sh
pnpm import:iba -- --dry-run --cache-dir data/imports/cache
```

Persist after review:

```sh
pnpm import:iba -- --persist --cache-dir data/imports/cache
```

Useful safety controls:

```text
--delay-ms 1250        minimum delay; cannot be below 250 ms
--max-pages 20         bounded index pagination
--expected-count 102   explicit drift expectation
--start-url URL         must remain HTTPS on iba-world.com
--database-url URL      explicit operator override
```

Idempotency uses source locators and normalized fingerprints. Source snapshots are content-addressed, so a changed page becomes a new observation instead of rewriting the past. Import runs, items, normalized staging payloads, and issues make each run inspectable. `--persist` writes parser-valid formulations automatically and records unresolved/problematic rows as issues; per-record human approval is an operator procedure, not an enforced browser gate.

## Supplied Flavor Thesaurus PDF

The complete supplied edition is 415 physical PDF pages. Its structured wheel contains 99 named headings in 16 source families and 1,089 distinct unordered pair entries. The author explicitly describes the selection and classification as subjective and preparation-dependent.

The extractor:

- accepts only a local regular file with a `.pdf` extension and PDF signature;
- rejects files above 250 MB;
- invokes `pdftotext` without uploading the document;
- recognizes the edition’s known headings and family layout;
- emits normalized unordered endpoint pairs with physical page locators;
- stores a document hash and statistics, not the book’s prose;
- marks every candidate `source_supported_unreviewed`.

Create a review artifact:

```sh
pnpm import:flavor -- "/absolute/path/to/The Flavor Thesaurus.pdf" \
  --dry-run \
  --candidate-output data/imports/reports/flavor-candidates.json
```

Persist candidates and occurrences:

```sh
pnpm import:flavor -- "/absolute/path/to/The Flavor Thesaurus.pdf" --persist
```

Promotion to an approved cocktail relationship is a separate human decision. A reviewer can map composite headings to concrete ingredients, record preparation/context, choose an evidence type, set a conservative weight in `[-1, 1]`, mark subjectivity/confidence, reject a food-only relationship, or leave it unresolved. The schema supports decisions and evidence, but this release has no dedicated promotion CLI or browser UI; review is a manual database/application-development workflow. Pair presence alone never proves a cocktail quantity, archetype, or balance.

The starter relationship-file schema permits `common-pairing`, `complementary`, `contrasting`, `context-dependent`, and `problematic` (the checked-in rows currently use the first four). PostgreSQL supports the wider seven-value vocabulary by also including `bridge` and `unusual_established`. The compiled generator catalog is a third representation and must be updated deliberately; it does not inherit database edges automatically.

## Import issue policy

The following are reported rather than discarded:

- fetch or parser failure;
- missing or unexpected pages/categories;
- malformed ingredient lines;
- unsupported or ambiguous units;
- unspecified or suspicious quantities;
- unresolved ingredients or aliases;
- duplicate cocktail names/formulation fingerprints;
- broken source locators or unexpected counts;
- flavor headings, families, or pair totals drifting from the inspected edition.

An operator should resolve issues by adding reviewed aliases/data, correcting a parser with a regression fixture, or recording a review decision. Raw payloads are immutable evidence and should not be hand-edited.

## Source update checklist

1. Run a dry import into a fresh report/cache.
2. Compare discovery counts, category distribution, issue codes, and fingerprints with the previous run.
3. Add sanitized parser fixtures for new markup/unit cases.
4. Review new aliases and never resolve a brand/category ambiguity by string similarity alone.
5. Persist the run and resolve review items.
6. Create a new dataset version after approved knowledge changes.
7. Run data-quality tests, generator regressions, and the stress comparison.
