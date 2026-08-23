# Cocktail engine

## Scope and guarantees

The engine proposes bartender-reviewable recipes. It guarantees deterministic execution for a generator version, catalog version, normalized constraint set, and seed. An accepted output has no error-severity validation failure for facts the active catalog can calculate, and it has passed the confidence gate. Unknown composition can produce warnings instead of rejection, so acceptance is not a guarantee that every ABV or balance dimension was known. The engine does not guarantee subjective deliciousness.

All canonical volumes inside the engine are milliliters. ABV is percent volume/volume (`40` means 40%). Composition properties are nullable. Missing ABV, sugar, titratable acidity, salt, fat, protein, bitterness, body, aroma, flavor intensity, or carbonation is not treated as zero; it is recorded in the balance vector and reduces data completeness/confidence. Density is used only for mass/volume conversion, so missing density makes that conversion explicitly unavailable but is not part of the balance-completeness denominator.

## Ingredient roles

Roles are weighted affinities, not exclusive categories: base, acid, sweetener, modifier, bitter, lengthener, carbonation, aromatic, and texture. One ingredient can fill several roles, but a generated component is assigned one structural slot so required-role coverage remains auditable.

Each ingredient also carries a family, flavor descriptors, a sensory reference dose, optional physical flags, and separately quantified alcohol, sugar, titratable acid, salt, density, bitterness, body, aroma, intensity, carbonation, fat, and protein.

## Archetypes

An archetype is a versioned constraint set. It specifies required/optional role slots, allowed ingredient families, minimum role affinity, quantity minimum/target/maximum/step, addition stage, ingredient-count bounds, allowed/default techniques, service, and hard/ideal target ranges.

Hard ranges describe the boundary this implementation will accept. Ideal ranges contribute to ranking. Neither is universal cocktail truth. Adding or changing a range changes generator behavior and therefore requires a generator/archetype version change, stress comparison, and seed regression review.

## Balance and dilution

For components `i`, pre-dilution alcohol is calculated as:

```text
ethanol_ml = sum(component_ml_i * abv_percent_i / 100)
finished_abv_percent = ethanol_ml / final_volume_ml * 100
```

Sugar, titratable acid, and salt use mass per volume and are reported as finished grams per liter. They remain separate; pH is not used as a substitute for titratable acidity. Sensory sweetness, acidity, alcohol heat, bitterness, salinity, body, aroma, texture, and carbonation are separately normalized working scores.

Technique dilution is a bounded heuristic model. It reports both `addedWater / dilutionBaseVolume` and `addedWater / finalVolume`, because the two commonly confused denominators yield different percentages. Current calibration is informed by controlled bartender-practice experiments, then narrowed by archetype validation. Real dilution varies with ice, temperature, vessel, time, motion, and operator.

## Compatibility layers

The implementation never lets one favorable flavor edge overrule a structural failure. It evaluates:

- flavor evidence and bridge quality;
- role and archetype structure;
- intensity/focus and redundancy;
- raw and perceived balance;
- dairy, protein, fat, particles, and carbonation flags;
- addition stage and technique;
- final service format.

Unknown flavor pairs are uncertainty, not automatic incompatibility. Strong negative edges in the active runtime catalog are hard conflicts. Data policy requires culinary-source candidates to be reviewed before promotion, but the current generator uses a separately maintained compiled compatibility map and does not query PostgreSQL provenance or approval state at runtime. Importing or approving a database relationship alone therefore does not change generation.

## Candidate search and scoring

Candidate pools are stable-sorted and bounded per slot. A seeded PRNG forks labeled streams for ingredient construction, quantity optimization, final selection, naming, and text. This prevents an unrelated random draw in one stage from perturbing every later stage.

Hard errors reject a candidate. Survivors receive an inspectable 100-point breakdown for archetype/ratio, balance, flavor, role coverage, physical/technique confidence, focus/complexity, aroma/body/texture, serving format, and data confidence. A confidence threshold is applied after scoring. Experimental output is opt-in.

Selection has two seeded stages. The engine ranks accepted candidates, retains the best candidate for each represented archetype, and makes a score-weighted archetype choice. It then makes a score-weighted choice among candidates from that archetype whose score is within 3.5 points of the archetype's best. This preserves controlled variation without letting a hard failure into either pool.

## Locks and modification

An identity lock forces that ingredient into a compatible slot selected by family and role affinity; its amount is still optimized. A quantity is fixed only when `lockQuantity` is true and an explicit amount is supplied. Every unlocked identity and amount may move. Modification commands shift archetype targets and rerun optimization; `sweeter`, for example, is not implemented as a blind syrup addition.

## Procedural text

Names use bounded seeded grammars keyed to the selected archetype and stored ingredient/flavor facts. The built-in collision set contains six classics, and callers can provide additional reserved names such as the preceding generated result; deterministic suffix fallback bounds retries. It is not yet a database-wide reservation service. Descriptions state only computed or catalog facts. `Why This Works` renders the generation trace—roles, balance, runtime compatibility, bridge, technique, and service—without inventing sensory certainty or history. Garnish is clearly labeled as a procedural recommendation rather than a canonical or sourced fact.

## Measurement output

- Milliliters are canonical and rounded to bartender-friendly increments.
- Ounces are derived from `1 US fl oz = 29.5735 ml`.
- Parts preserve ratios and do not claim a physical unit.
- Grams require a known density; a missing density must produce an explicit unknown/error rather than an assumed conversion.
- Test and double serves scale every component together; parts remain unchanged.

## Safe calibration workflow

1. Add or update sourced ingredient facts without replacing unknowns.
2. Increment the catalog/dataset version.
3. Change one documented heuristic group at a time.
4. Run unit, property, invariant, archetype, and regression tests.
5. Run at least 5,000 stress seeds and compare distribution/rejection reports.
6. Review extreme outputs and representative fixed seeds with a bartender.
7. Increment the generator version for behavior-changing code or thresholds.
