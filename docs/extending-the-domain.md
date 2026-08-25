# Extending domain knowledge and rules

## Know which data plane you are changing

This release intentionally has three data planes rather than an implicit synchronization path:

1. `data/seed` is the validated, provenance-aware starter bundle. `pnpm db:seed` writes its 47 ingredients, 20 formulations, and related reference records to PostgreSQL. Production Compose then runs `pnpm db:ensure-iba` so a fresh deployment does not stop at the starter formulation count.
2. `src/domain/catalog/reference.ts` is the generator's compiled runtime catalog. It currently contains 29 ingredients and its own compatibility edges. Generator and stress results reflect this catalog, not every row in PostgreSQL.
3. Explicit IBA and Flavor PDF imports write snapshots, staging records, candidates, issues, and valid normalized records to PostgreSQL. They do not change the compiled generator catalog.

When no database is configured, public library pages use the small embedded display catalog, including 13 ingredient profiles. Changing `data/seed` affects DB-backed pages after reseeding, but does not affect generator behavior until the runtime catalog or a future approved-snapshot adapter is deliberately updated. Likewise, promoting an imported relationship in PostgreSQL does not make it a generator edge automatically.

## Add an ingredient

1. Choose a stable lowercase kebab-case identifier. Identity is conceptual; preparation state and brand/category distinctions must not be collapsed merely because names resemble each other.
2. Add aliases only when they unambiguously resolve to that identity. Normalized aliases must be unique.
3. Assign a family and one or more weighted role contributions with a written rationale.
4. Record quantified properties as sourced ranges with basis, confidence, and source IDs. Use `null` for every unknown. Use numeric zero only when absence is actually known (for example, verified zero alcohol).
5. Add sensory descriptors and physical flags. Dairy, egg/protein, fat, particles, carbonation, and perishability affect validation and handling.
6. Link source records and a concise original data note; do not paste copyrighted prose.
7. If it is prepared, define a preparation with inputs, ordered method/control points, expected yield when known, storage, and source. Do not create recursive cycles.
8. Add reviewed flavor relationships and substitutions separately. The starter relationship schema accepts five relationship types, while PostgreSQL supports seven; do not assume the runtime generator map is synchronized. A substitution must state direction, quantity basis/range, role coverage, adjustments, constraints, confidence, and evidence.
9. If the ingredient must participate in generation, add and calibrate it separately in `src/domain/catalog/reference.ts` (or implement a reviewed immutable catalog adapter) and add domain tests.
10. Run `pnpm data:validate` and data-quality tests. Run generator tests and the stress comparison only for changes to the runtime catalog/rules, and inspect ingredient frequency/extremes.
11. Increment the relevant seed dataset and/or generator catalog version before publishing.

## Add or revise a cocktail family

1. Research representative established formulations and service practice; cite sources.
2. Define structural roles before numerical ratios. Identify required, optional, and prohibited roles and the permitted ingredient families/affinities for each slot.
3. Define minimum/preferred/maximum ingredient count, quantity hard/target bands, and bartender step sizes.
4. Define techniques, addition stages, service ice/glassware, expected dilution model, final-volume/ABV bands, and each balance dimension’s hard and ideal range.
5. Document whether every number is measured, derived, category-based, expert practice, or a sensory heuristic. State its range and limitation.
6. Add direct validation tests for required/optional roles, ratio edges, technique, volume, ABV, and incompatible physical cases.
7. Generate many constrained examples for that family and run the full stress suite. Inspect rejection rate, ingredient/base distribution, pair frequency, duplicates, and extreme balance values.
8. Add fixed seed regressions for representative and boundary cases.
9. Increment the archetype and generator versions if output behavior changes.

## Adjust scoring or balance rules

Hard gates and soft scores solve different problems. Never compensate for an impossible structure by adding score weight. Keep score dimensions independent and capped. Change only one calibration group at a time and record:

- what the heuristic represents;
- its input/output range;
- why it exists and the supporting source/practice;
- expected distributional effect;
- known limitations and ingredient/archetype contexts;
- before/after stress report and fixed-seed changes.

If a change causes a known seed to differ, review the new drink rather than mechanically updating the expected fixture. Accept the regression only with an explicit generator-version change.

## Add procedural language

Names, descriptions, and explanations are structured grammars—not free-form copy generation. Vocabulary entries require applicability tags and exclusions. Templates can mention only facts present in the generation trace/catalog. Add collision, determinism, grammar, and missing-data tests. Do not add history, origin, or sensory certainty to a template.

## Promote a flavor candidate

There is no dedicated promotion CLI or browser queue in this release. The steps below describe the manual review decision the relational model supports; implement an audited application command/UI before treating it as routine production CMS work.

1. Open its source occurrence and physical page locator.
2. Resolve composite book headings to concrete cocktail ingredients without erasing the original heading.
3. Decide whether the preparation/context applies to drinks.
4. Choose complementary, contrasting, bridge, common pairing, unusual established, problematic, or context-dependent.
5. Assign a cautious weight in `[-1, 1]`, confidence, subjectivity, conditions, reviewer, and note.
6. Keep multiple evidence rows when sources agree or disagree.
7. Add a validation fixture if the edge introduces a strong conflict or materially changes generator selection.

The number is a ranking heuristic, never a probability or proof that arbitrary quantities will work.
