# Mr Koktel implementation brief

This document preserves the pre-implementation research and proposed architecture. For the exact current feature boundary and verified status, use `requirements-audit.md`; where the proposal is broader than the first release, the audit takes precedence.

Status: approved engineering baseline for the greenfield implementation  
Prepared: 2026-08-23  
Runtime AI policy: prohibited

## Executive decision

Mr Koktel will be a self-hosted TypeScript application with a Next.js App Router web layer, a framework-independent cocktail domain package, PostgreSQL 18, Drizzle ORM, Zod validation, Vitest, Playwright, and a Docker Compose deployment. The generator will be a versioned, seeded, bounded-search rules engine. It will not make network calls while designing a drink and it will contain no LLM, embedding, vector, model, prompt, or generative service dependency.

The first production dataset will combine a reproducible IBA import with curated ingredient and archetype data. Flavor Thesaurus relationships enter a review queue before they can affect generation. This prevents a culinary pairing from being mistaken for proof that a particular cocktail structure or quantity is sound.

## 1. Supplied flavor PDF findings

The complete 415-page PDF was inspected as text and through representative rendered pages, including the introduction, multiple flavor sections, and the bibliography/copyright matter.

The source contains:

- 99 named flavor headings organized into 16 adjacent families;
- 4,851 mathematically possible unordered pairs among those headings;
- 1,089 distinct pair relationships actually given entries in this edition;
- composite headings such as `Anise` (which covers several anise-like ingredients) and preparation-dependent categories such as cabbage;
- explanations, examples, short recipes, cultural references, scientific observations, and the author's judgments mixed together in prose.

The 16 source families are Roasted, Meaty, Cheesy, Earthy, Mustardy, Sulfurous, Marine, Brine & Salt, Green & Grassy, Spicy, Woodland, Fresh Fruity, Creamy Fruity, Citrusy, Berry & Bush, and Floral Fruity.

The source itself says its selection, taxonomy, and judgments are incomplete and subjective. It also stresses that preparation can change flavor character. Therefore:

- the family wheel is preserved as one sourced taxonomy, not as the application's only ontology;
- each extracted pair starts as `source_supported_unreviewed` with a subjective flag;
- presence of a pair creates evidence, not an automatic high score;
- composite book headings map to one or more concrete application ingredients through aliases;
- context, preparation state, and cocktail relevance are curated separately;
- no source prose or recipes are republished;
- only normalized names, pair presence, source locator, reviewer decisions, and short original notes are stored.

The PDF parser will emit a stable candidate file with normalized unordered pairs and physical PDF-page locators. A review command and admin queue can accept, reject, contextualize, split composite headings, set a cautious heuristic weight, or mark a relationship as unsuitable for drinks.

## 2. IBA website findings

The official IBA index currently exposes 102 cocktail cards over six pages of card content, with 20 cards on pages 1-5 and 2 on page 6. Live verification fetched seven index URLs—the base URL plus `/page/1/` through `/page/6/`—because the base URL and `/page/1/` are two locators for the same first page. Cards provide cocktail name, URL, current IBA category, image URL, and a volatile view count. The visible categories are The Unforgettables, Contemporary Classics, and New Era. The IBA homepage separately advertises a 2026 book of 101 cocktails, so the importer must report the observed count rather than assume it.

Individual pages consistently expose:

- canonical page title and URL;
- category in the page taxonomy/breadcrumb;
- ingredient list;
- method paragraphs;
- garnish text;
- an image URL and optional video;
- occasionally factual notes or history embedded after the method.

The pages do not consistently provide glassware, ice, technique as a controlled value, structured history, creator, origin, ingredient roles, densities, sweetness, acidity, ABV metadata, or explicit quantities for every top-up ingredient. Examples include `Soda Water` with no amount, `N/A` garnishes, bar-spoon/teaspoon/piece/dash/drop units, formatting differences such as `30ml`, and source spelling such as `Ron`. These must be retained in raw import data and normalized through aliases or review rather than silently corrected.

The site is WordPress/Elementor. The custom cocktail post type is not exposed by the public WordPress REST type endpoint, so the importer will parse public HTML. Discovery uses `.iba-cocktails-container .cocktail > a`, and detail parsing is anchored to semantic heading text (`Ingredients`, `Method`, `Garnish`) rather than unstable Elementor element IDs. `robots.txt` permits these public paths and only disallows `/wp-admin/`; the importer will identify itself, rate-limit requests, retry conservatively, cache raw HTML by content hash, and never import site photography without a separate license decision.

Canonical sources:

- [IBA All Cocktails](https://iba-world.com/cocktails/all-cocktails/)
- [IBA cocktail-list history and categories](https://iba-world.com/cocktails/)
- [Representative Daiquiri page](https://iba-world.com/iba-cocktail/daiquiri/)
- [Representative Ramos Fizz page](https://iba-world.com/iba-cocktail/ramos-fizz/)

## 3. Supplementary cocktail-theory research

IBA recipes provide canonical formulations, not a complete design theory. The engine additionally needs versioned, documented assumptions for:

- archetype role structures and ratio bands;
- titratable acidity versus pH;
- sugar concentration/Brix and perceived sweetness;
- the sensory contribution of ethanol, temperature, bitterness, carbonation, and dilution;
- technique-specific dilution distributions;
- intentional and accidental protein/dairy curdling;
- foam, emulsification, fat, viscosity, insoluble solids, and carbonation safety;
- fortified wines, liqueurs, amari, and ingredients that contribute to several roles;
- low/no-ABV structure, where alcohol cannot supply body or length;
- advanced preparations and batch yield.

Research does not support one universal numerical definition of a balanced drink. Ethanol changes bitterness, sweetness, sourness, burn, and astringency, with meaningful differences between people and matrices. Food-foam research likewise shows that pH, viscosity, protein type, and processing all affect stability. Consequently, raw measurable values and application heuristics will be stored separately.

Useful evidence includes the sensory study [Perceptual Qualities of Ethanol Depend on Concentration](https://pmc.ncbi.nlm.nih.gov/articles/PMC5006941/), the food-science review [Role of Proteins on Formation, Drainage, and Stability of Liquid Food Foams](https://www.annualreviews.org/content/journals/10.1146/annurev-food-030216-030009), and the trade-practice overview [Using Acids in Cocktails](https://www.diageobaracademy.com/en-zz/home/bartender-skills-and-techniques/using-acids-in-cocktails). Application documentation will label bartender ratios and dilution bands as calibratable working heuristics, never laboratory constants.

## 4. Ingredient model

An ingredient is an entity, not a recipe-line string. Core records contain identity, aliases, hierarchy, category, preparation state, alcohol range, density, sugar concentration, titratable acidity, optional pH, bitterness, salinity, body, viscosity, aromatic/flavor intensity, carbonation, fat, protein, color, storage, seasonality, allergen/dietary data, confidence, and review status.

Roles are many-to-many and weighted. A sweet vermouth can contribute alcohol, sweetness, bitterness, body, wine, and aroma simultaneously. Quantified properties remain nullable; an unknown value is never replaced with a plausible-looking default. Generator eligibility requires the particular minimum metadata used by an archetype.

Prepared ingredients are recursive recipes. A formulation component references either a base ingredient or a preparation. A preparation has its own inputs, stages, yield, storage, and source records. Cycles are prohibited by validation.

## 5. Cocktail model

`cocktail` identifies the drink concept. `cocktail_formulation` identifies one version of it. IBA, historical, house, bartender, and generated formulations can coexist without overwriting one another.

A formulation owns ordered components, canonical quantities, roles, steps, technique, glassware, ice, garnish, serving format, optional computed technical profile, status, provenance, and confidence. Historical claims are stored as claims/citations with an explicit certainty such as `confirmed`, `probable`, `disputed`, or `unknown`.

## 6. Flavor graph

The flavor graph is an undirected canonical pair with optional directed contextual annotations. A relationship stores both ingredient endpoints, relationship type, cautious weight in `[-1, 1]`, context, preparation state, source, confidence, subjectivity, review status, and reviewer note.

Relationship types are `complementary`, `contrasting`, `bridge`, `common_pairing`, `unusual_established`, `problematic`, and `context_dependent`. The number is a ranking heuristic, not a scientific probability. Multiple evidence rows can support one consolidated relationship. Generator scoring uses only approved relationships; unknown pairings receive a neutral/uncertain treatment rather than an invented penalty.

## 7. Archetype system

Archetypes are versioned rule sets, separate from IBA categories. Initial implemented archetypes will cover Sour/Daiquiri, Daisy/Margarita/Sidecar, Collins/Fizz/Rickey, Highball/Mule, Old Fashioned, Manhattan/Martini/Martinez, Negroni/Boulevardier, Spritz, Cobbler, Flip, Punch/Swizzle, sparkling cocktails, low-ABV, and zero-ABV.

Each has required/optional/prohibited roles, ingredient-count limits, ratio targets and hard ranges, raw and perceived balance windows, ABV/volume ranges, allowed techniques, dilution range, carbonation rule, serving formats, and garnish logic. Family variants inherit from a parent rule and narrow it. Rules are inspectable data plus typed validation code, not UI conditionals.

## 8. Balance model

The engine first computes raw quantities:

- ingredient and pre-dilution volume;
- pure ethanol volume;
- sugar grams;
- acid grams and final titratable-acidity estimate;
- sodium/salinity when known;
- expected added water by technique;
- final volume and ABV.

It then computes separate normalized heuristics for perceived sweetness, acidity, bitterness, alcohol heat, salinity, body, aroma, and texture. Perception adjustments are modest and documented: dilution lowers concentration, serving cold suppresses some intensity, carbonation raises brightness/attack, ethanol contributes bitterness/heat, salt can soften bitterness, and body changes persistence. Missing required measurements lower confidence; they do not become zero.

The optimizer evaluates the full vector against archetype-specific target ranges. Modification operations change targets and rerun the optimizer across every unlocked contributor. `Sweeter` is therefore not implemented as a blind syrup increment.

## 9. Generator algorithm

1. Normalize and validate constraints.
2. Resolve available, required, excluded, and locked ingredients.
3. Select viable archetypes.
4. Expand required and optional role slots.
5. Build stable, sorted candidate pools from role assignments and metadata.
6. Reject forbidden, unavailable, physically impossible, and technique-incompatible choices.
7. Construct bounded candidates with a seeded PRNG and beam-search style pruning.
8. Assign archetype-relative quantities and optimize within practical bartender increments.
9. Compute raw balance, perceived profile, ABV, dilution, volume, and physical checks.
10. Reject hard invariant failures.
11. Score remaining candidates by independent dimensions.
12. Rank deterministically, retain the best survivor per represented archetype, choose an archetype with score-weighted seeded randomness, then choose within 3.5 points of that archetype's best.
13. Generate a collision-safe name, factual description, and explanation from the stored trace.

Stable input ordering, `generator_version`, `dataset_version`, normalized constraints, and the seed define reproducibility.

## 10. Scoring system

Hard gates are not averaged away. Required-role coverage, exclusions, quantity sanity, archetype ratio bounds, physical feasibility, technique feasibility, final-volume bounds, and ABV bounds must pass.

Accepted candidates receive a 100-point score:

| Dimension | Weight |
| --- | ---: |
| Archetype and ratio fit | 22 |
| Multi-dimensional balance | 20 |
| Flavor evidence and bridge quality | 15 |
| Role coverage and ingredient contribution | 10 |
| Physical and technique confidence | 10 |
| Focus, complexity, and redundancy | 8 |
| Aroma, body, and texture fit | 7 |
| Serving-format fit | 4 |
| Data confidence | 4 |

Initial bands are High Confidence at 82+, Medium Confidence at 70-81.99, Experimental at 60-69.99, and reject below 60. These are versioned calibration values. Novelty can distinguish otherwise strong results but cannot rescue a structurally weak drink.

## 11. Procedural naming

Names use seeded grammar templates and vocabularies keyed to family, base, dominant approved flavors, appearance, season, strength, carbonation, and mood. Vocabulary carries applicability tags and exclusions. The collision set contains canonical names, aliases, imported names, and saved/generated names. A deterministic suffix grammar is the bounded fallback after repeated collisions.

## 12. Procedural descriptions and explanations

Descriptions are assembled from typed facts with varied seeded templates. They may state family, base, dominant profile, texture, strength, technique, and garnish only when those facts exist.

`Why This Works` is rendered from the generation trace: archetype, role assignments, approved pair evidence, bridge ingredients, balance-window results, ABV/dilution estimates, and technique decisions. Templates cannot invent history, sensory certainty, or a source claim.

## 13. Relational schema

Primary groups are:

- provenance: `sources`, `source_snapshots`, `citations`, `claims`;
- ingredients: `ingredient_categories`, `ingredients`, `ingredient_aliases`, `roles`, `ingredient_roles`, `allergens`, `ingredient_allergens`;
- flavor: `flavor_families`, `flavor_descriptors`, `ingredient_flavors`, `flavor_relationships`, `flavor_relationship_evidence`;
- cocktails: `cocktails`, `cocktail_aliases`, `cocktail_formulations`, `formulation_components`, `formulation_steps`, `techniques`, `glassware`, `ice_styles`, `garnishes`;
- preparations: `preparations`, `preparation_components`, `preparation_steps`;
- rules: `archetypes`, `archetype_roles`, `archetype_ratio_rules`, `generator_versions`, `dataset_versions`;
- substitutions: `substitutions`, `substitution_adjustments`;
- ingestion: `import_runs`, `import_items`, `import_issues`, `review_decisions`;
- generated/user data: `generation_records`, `generated_components`, `bartender_feedback`, `bar_inventories`, `favorites`, `collections`, `collection_items`, `personal_notes`.

Foreign keys, unique normalized aliases, endpoint ordering constraints, property range checks, and orphan checks are enforced where PostgreSQL can express them. Recursive preparation-cycle prevention requires application validation; it is not a database constraint in this release. JSONB is reserved for immutable raw import payloads, generator traces/constraints, and rule-version snapshots where preserving the exact document is more valuable than querying each key.

## 14. Ingestion architecture

Both importers follow `discover -> fetch/extract -> raw snapshot -> parse -> normalize -> resolve -> validate -> review -> persist`.

IBA imports are rerunnable and idempotent by source URL plus formulation fingerprint. Network access is required only for an explicit import command, never for normal application use. Raw HTML is content-addressed and import reports list every unresolved ingredient, unit, quantity, category, duplicate, malformed record, and fetch failure.

Flavor PDF extraction accepts a local path, uses `pdftotext`, matches only the known source headings, deduplicates unordered pairs, records physical-page locators, and writes candidate rows. It intentionally does not copy prose or infer relationship strength from adjectives. Review decisions are auditable and can be replayed.

## 15. Technology stack

- Node.js 24 LTS and pnpm;
- TypeScript in strict mode;
- Next.js App Router, React, and server route handlers;
- PostgreSQL 18 with `pg_trgm` for indexed fuzzy-name search;
- Drizzle ORM with checked-in SQL migrations;
- Zod at every external input boundary;
- Vitest and fast-check-style deterministic invariant loops for the domain engine;
- Playwright for browser workflows;
- Cheerio for reviewable HTML parsing;
- Argon2id password hashing or a secret-derived admin verifier, signed HttpOnly sessions, origin checks, and rate limiting.

Next.js officially supports full-featured self-hosted Node and Docker deployments and recommends a reverse proxy for production: [Next.js self-hosting guide](https://nextjs.org/docs/app/guides/self-hosting). Node 24 is the current LTS line: [Node release schedule](https://nodejs.org/en/about/previous-releases). PostgreSQL 18 is the current stable major line: [PostgreSQL release news](https://www.postgresql.org/about/news/).

## 16. Website structure

- `/` editorial discovery, fast search, featured canonical drinks, and a direct create action;
- `/cocktails` searchable/filterable library;
- `/cocktails/[slug]` premium formulation detail with source and technical views;
- `/create` simple Random Cocktail and advanced guided generation;
- `/generated/[id-or-seed]` result, locks, rebalancing controls, test serve, and trace-based explanation;
- `/ingredients` and `/ingredients/[slug]` ingredient knowledge and pair graph;
- `/bar` inventory and What Can I Make classifications;
- `/method` transparent engine, heuristics, versions, and limitations;
- `/admin` protected content, import-run, issue, and flavor-review tools.

The visual system is dark editorial rather than dashboard-like: near-black ink, warm paper/gold accents, berry/citrus highlights, display serif paired with a clean grotesk, dense but breathable cards, restrained translucency, tactile controls, responsive recipe layouts, visible focus, and reduced-motion alternatives.

## 17. Docker architecture

A multi-stage production Dockerfile builds a minimal Next.js standalone image on Node 24. Docker Compose supplies:

- `db`: PostgreSQL 18 with persistent volume and health check;
- `migrate`: one-shot checked-in migration and seed job;
- `app`: non-root production server depending on a healthy database and successful migration;
- optional development override with bind mount and hot reload.

The app exposes separate liveness and readiness endpoints. Production docs cover clone/start, environment setup, migration, explicit IBA/PDF import, backup/restore, reverse-proxy configuration, and upgrades. The host needs only Docker and Docker Compose.

## 18. Major uncertainties and risks

- Flavor judgments are subjective and cooking context is not automatically beverage context. Mitigation: review gate, context tags, conservative weights, and separation from structural scoring.
- IBA markup and formulations can change. Mitigation: heading-anchored parsers, snapshots, parser fixtures, content fingerprints, import reports, and no silent overwrite.
- IBA image licensing is not established. Mitigation: store a source URL for review but do not copy or display it by default.
- Ingredient chemistry is often brand-, batch-, season-, and temperature-dependent. Mitigation: ranges, nullable values, provenance, confidence, and user-visible approximation labels.
- No formula can taste. Mitigation: meaningful rejection threshold, experimental opt-out, stress/regression tests, transparent trace, and bartender feedback for manual calibration.
- The complete specification is larger than a single release. The requirement matrix will distinguish implemented, partial, and not-applicable items with reasons; no placeholder control will be presented as complete.
- In-memory rate limiting is instance-local. It is suitable for one VPS instance; multi-instance deployment would require a shared limiter.
- Admin authentication is intentionally single-bartender in the first release. The schema keeps ownership columns so multi-user accounts can be added without changing cocktail records.
