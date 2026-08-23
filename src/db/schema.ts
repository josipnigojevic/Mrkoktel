import { sql } from "drizzle-orm";
import {
  AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

const auditColumns = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
};

export const sourceKind = pgEnum("source_kind", ["website", "pdf", "book", "manual", "generated"]);
export const importKind = pgEnum("import_kind", ["iba", "flavor_pdf", "seed", "manual"]);
export const importRunStatus = pgEnum("import_run_status", ["running", "succeeded", "partial", "failed"]);
export const importItemStatus = pgEnum("import_item_status", [
  "discovered",
  "fetched",
  "parsed",
  "staged",
  "persisted",
  "skipped",
  "failed",
]);
export const issueSeverity = pgEnum("issue_severity", ["info", "warning", "error"]);
export const reviewStatus = pgEnum("review_status", [
  "source_supported_unreviewed",
  "needs_review",
  "approved",
  "rejected",
]);
export const confidenceLevel = pgEnum("confidence_level", ["unknown", "low", "medium", "high"]);
export const claimCertainty = pgEnum("claim_certainty", ["unknown", "disputed", "probable", "confirmed"]);
export const ibaCategory = pgEnum("iba_category", [
  "the_unforgettables",
  "contemporary_classics",
  "new_era",
  "other",
]);
export const formulationStatus = pgEnum("formulation_status", ["draft", "review", "published", "superseded"]);
export const quantityKind = pgEnum("quantity_kind", ["exact", "range", "count", "to_taste", "top_up", "unspecified"]);
export const flavorRelationshipType = pgEnum("flavor_relationship_type", [
  "complementary",
  "contrasting",
  "bridge",
  "common_pairing",
  "unusual_established",
  "problematic",
  "context_dependent",
]);
export const generationStatus = pgEnum("generation_status", ["candidate", "saved", "served", "archived"]);
export const feedbackVerdict = pgEnum("feedback_verdict", ["untested", "needs_work", "good", "excellent"]);

export const sources = pgTable(
  "sources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    kind: sourceKind("kind").notNull(),
    name: text("name").notNull(),
    canonicalUrl: text("canonical_url"),
    publisher: text("publisher"),
    edition: text("edition"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    licenseNote: text("license_note"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    ...auditColumns,
  },
  (table) => [uniqueIndex("sources_canonical_url_unique").on(table.canonicalUrl)],
);

export const sourceSnapshots = pgTable(
  "source_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sourceId: uuid("source_id").references(() => sources.id, { onDelete: "set null" }),
    locator: text("locator").notNull(),
    contentType: text("content_type").notNull(),
    contentSha256: varchar("content_sha256", { length: 64 }).notNull(),
    rawContent: text("raw_content"),
    byteLength: integer("byte_length").notNull(),
    httpStatus: integer("http_status"),
    responseHeaders: jsonb("response_headers").$type<Record<string, string>>().default({}).notNull(),
    retrievedAt: timestamp("retrieved_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("source_snapshots_locator_hash_unique").on(table.locator, table.contentSha256),
    index("source_snapshots_source_idx").on(table.sourceId),
  ],
);

export const citations = pgTable(
  "citations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sourceId: uuid("source_id").notNull().references(() => sources.id, { onDelete: "cascade" }),
    snapshotId: uuid("snapshot_id").references(() => sourceSnapshots.id, { onDelete: "set null" }),
    locator: text("locator").notNull(),
    label: text("label"),
    accessedAt: timestamp("accessed_at", { withTimezone: true }).defaultNow().notNull(),
    ...auditColumns,
  },
  (table) => [index("citations_source_idx").on(table.sourceId)],
);

export const claims = pgTable(
  "claims",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    subjectType: text("subject_type").notNull(),
    subjectId: uuid("subject_id").notNull(),
    claimType: text("claim_type").notNull(),
    claimText: text("claim_text").notNull(),
    certainty: claimCertainty("certainty").default("unknown").notNull(),
    citationId: uuid("citation_id").references(() => citations.id, { onDelete: "set null" }),
    ...auditColumns,
  },
  (table) => [index("claims_subject_idx").on(table.subjectType, table.subjectId)],
);

export const importRuns = pgTable(
  "import_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    kind: importKind("kind").notNull(),
    status: importRunStatus("status").default("running").notNull(),
    sourceId: uuid("source_id").references(() => sources.id, { onDelete: "set null" }),
    importerVersion: text("importer_version").notNull(),
    inputLocator: text("input_locator").notNull(),
    options: jsonb("options").$type<Record<string, unknown>>().default({}).notNull(),
    report: jsonb("report").$type<Record<string, unknown>>().default({}).notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [index("import_runs_kind_started_idx").on(table.kind, table.startedAt)],
);

export const importItems = pgTable(
  "import_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    runId: uuid("run_id").notNull().references(() => importRuns.id, { onDelete: "cascade" }),
    externalKey: text("external_key").notNull(),
    sourceLocator: text("source_locator").notNull(),
    status: importItemStatus("status").notNull(),
    sourceFingerprint: varchar("source_fingerprint", { length: 64 }),
    normalizedFingerprint: varchar("normalized_fingerprint", { length: 64 }),
    snapshotId: uuid("snapshot_id").references(() => sourceSnapshots.id, { onDelete: "set null" }),
    rawPayload: jsonb("raw_payload").$type<Record<string, unknown>>().default({}).notNull(),
    normalizedPayload: jsonb("normalized_payload").$type<Record<string, unknown>>().default({}).notNull(),
    persistedEntityType: text("persisted_entity_type"),
    persistedEntityId: uuid("persisted_entity_id"),
    ...auditColumns,
  },
  (table) => [
    uniqueIndex("import_items_run_external_unique").on(table.runId, table.externalKey),
    index("import_items_fingerprint_idx").on(table.normalizedFingerprint),
  ],
);

export const importIssues = pgTable(
  "import_issues",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    runId: uuid("run_id").notNull().references(() => importRuns.id, { onDelete: "cascade" }),
    itemId: uuid("item_id").references(() => importItems.id, { onDelete: "cascade" }),
    severity: issueSeverity("severity").notNull(),
    code: text("code").notNull(),
    field: text("field"),
    message: text("message").notNull(),
    rawValue: text("raw_value"),
    details: jsonb("details").$type<Record<string, unknown>>().default({}).notNull(),
    status: reviewStatus("status").default("needs_review").notNull(),
    ...auditColumns,
  },
  (table) => [index("import_issues_run_status_idx").on(table.runId, table.status)],
);

export const reviewDecisions = pgTable(
  "review_decisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    subjectType: text("subject_type").notNull(),
    subjectId: uuid("subject_id").notNull(),
    decision: reviewStatus("decision").notNull(),
    reviewer: text("reviewer").notNull(),
    note: text("note"),
    patch: jsonb("patch").$type<Record<string, unknown>>().default({}).notNull(),
    decidedAt: timestamp("decided_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("review_decisions_subject_idx").on(table.subjectType, table.subjectId)],
);

export const ingredientCategories = pgTable(
  "ingredient_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    parentId: uuid("parent_id").references((): AnyPgColumn => ingredientCategories.id, { onDelete: "set null" }),
    description: text("description"),
    ...auditColumns,
  },
  (table) => [uniqueIndex("ingredient_categories_slug_unique").on(table.slug)],
);

export const ingredients = pgTable(
  "ingredients",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    categoryId: uuid("category_id").references(() => ingredientCategories.id, { onDelete: "set null" }),
    parentId: uuid("parent_id").references((): AnyPgColumn => ingredients.id, { onDelete: "set null" }),
    preparationState: text("preparation_state"),
    abvMin: numeric("abv_min", { precision: 6, scale: 3 }),
    abvMax: numeric("abv_max", { precision: 6, scale: 3 }),
    densityGPerMl: numeric("density_g_per_ml", { precision: 7, scale: 4 }),
    sugarGPer100Ml: numeric("sugar_g_per_100_ml", { precision: 8, scale: 3 }),
    sugarGPer100G: numeric("sugar_g_per_100_g", { precision: 8, scale: 3 }),
    brix: numeric("brix", { precision: 6, scale: 3 }),
    titratableAcidityGPerL: numeric("titratable_acidity_g_per_l", { precision: 8, scale: 3 }),
    ph: numeric("ph", { precision: 4, scale: 2 }),
    bitterness: numeric("bitterness", { precision: 6, scale: 3 }),
    salinityGPerL: numeric("salinity_g_per_l", { precision: 8, scale: 3 }),
    viscosityMpaS: numeric("viscosity_mpa_s", { precision: 10, scale: 3 }),
    carbonationVolumes: numeric("carbonation_volumes", { precision: 5, scale: 2 }),
    fatGPer100Ml: numeric("fat_g_per_100_ml", { precision: 8, scale: 3 }),
    proteinGPer100Ml: numeric("protein_g_per_100_ml", { precision: 8, scale: 3 }),
    bodyScore: numeric("body_score", { precision: 5, scale: 3 }),
    aromaScore: numeric("aroma_score", { precision: 5, scale: 3 }),
    colorHex: varchar("color_hex", { length: 7 }),
    storageNote: text("storage_note"),
    seasonality: jsonb("seasonality").$type<string[]>().default([]).notNull(),
    dietary: jsonb("dietary").$type<Record<string, boolean>>().default({}).notNull(),
    confidence: confidenceLevel("confidence").default("unknown").notNull(),
    status: reviewStatus("status").default("needs_review").notNull(),
    ...auditColumns,
  },
  (table) => [
    uniqueIndex("ingredients_slug_unique").on(table.slug),
    uniqueIndex("ingredients_normalized_name_unique").on(table.normalizedName),
    index("ingredients_name_trgm_idx").using("gin", table.name.op("gin_trgm_ops")),
    check("ingredients_abv_range_check", sql`${table.abvMin} is null or ${table.abvMax} is null or ${table.abvMin} <= ${table.abvMax}`),
    check("ingredients_ph_check", sql`${table.ph} is null or (${table.ph} >= 0 and ${table.ph} <= 14)`),
  ],
);

export const ingredientAliases = pgTable(
  "ingredient_aliases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ingredientId: uuid("ingredient_id").notNull().references(() => ingredients.id, { onDelete: "cascade" }),
    alias: text("alias").notNull(),
    normalizedAlias: text("normalized_alias").notNull(),
    locale: text("locale"),
    sourceId: uuid("source_id").references(() => sources.id, { onDelete: "set null" }),
    ...auditColumns,
  },
  (table) => [uniqueIndex("ingredient_aliases_normalized_unique").on(table.normalizedAlias)],
);

export const roles = pgTable(
  "roles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    ...auditColumns,
  },
  (table) => [uniqueIndex("roles_slug_unique").on(table.slug)],
);

export const ingredientRoles = pgTable(
  "ingredient_roles",
  {
    ingredientId: uuid("ingredient_id").notNull().references(() => ingredients.id, { onDelete: "cascade" }),
    roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
    weight: numeric("weight", { precision: 5, scale: 4 }).default("1").notNull(),
    confidence: confidenceLevel("confidence").default("unknown").notNull(),
    sourceId: uuid("source_id").references(() => sources.id, { onDelete: "set null" }),
  },
  (table) => [
    primaryKey({ columns: [table.ingredientId, table.roleId] }),
    check("ingredient_roles_weight_check", sql`${table.weight} >= 0 and ${table.weight} <= 1`),
  ],
);

export const allergens = pgTable(
  "allergens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    ...auditColumns,
  },
  (table) => [uniqueIndex("allergens_slug_unique").on(table.slug)],
);

export const ingredientAllergens = pgTable(
  "ingredient_allergens",
  {
    ingredientId: uuid("ingredient_id").notNull().references(() => ingredients.id, { onDelete: "cascade" }),
    allergenId: uuid("allergen_id").notNull().references(() => allergens.id, { onDelete: "cascade" }),
    mayContain: boolean("may_contain").default(false).notNull(),
    note: text("note"),
  },
  (table) => [primaryKey({ columns: [table.ingredientId, table.allergenId] })],
);

export const flavorFamilies = pgTable(
  "flavor_families",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sourceId: uuid("source_id").notNull().references(() => sources.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    ordinal: integer("ordinal").notNull(),
    ...auditColumns,
  },
  (table) => [
    uniqueIndex("flavor_families_source_slug_unique").on(table.sourceId, table.slug),
    uniqueIndex("flavor_families_source_ordinal_unique").on(table.sourceId, table.ordinal),
  ],
);

export const flavorHeadings = pgTable(
  "flavor_headings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    familyId: uuid("family_id").notNull().references(() => flavorFamilies.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    ordinal: integer("ordinal").notNull(),
    isComposite: boolean("is_composite").default(false).notNull(),
    ...auditColumns,
  },
  (table) => [
    uniqueIndex("flavor_headings_family_slug_unique").on(table.familyId, table.slug),
    uniqueIndex("flavor_headings_normalized_unique").on(table.normalizedName),
  ],
);

export const ingredientFlavorHeadings = pgTable(
  "ingredient_flavor_headings",
  {
    headingId: uuid("heading_id").notNull().references(() => flavorHeadings.id, { onDelete: "cascade" }),
    ingredientId: uuid("ingredient_id").notNull().references(() => ingredients.id, { onDelete: "cascade" }),
    mappingKind: text("mapping_kind").default("exact").notNull(),
    confidence: confidenceLevel("confidence").default("unknown").notNull(),
    status: reviewStatus("status").default("needs_review").notNull(),
  },
  (table) => [primaryKey({ columns: [table.headingId, table.ingredientId] })],
);

export const flavorPairCandidates = pgTable(
  "flavor_pair_candidates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sourceId: uuid("source_id").notNull().references(() => sources.id, { onDelete: "cascade" }),
    headingAId: uuid("heading_a_id").notNull().references(() => flavorHeadings.id, { onDelete: "cascade" }),
    headingBId: uuid("heading_b_id").notNull().references(() => flavorHeadings.id, { onDelete: "cascade" }),
    substantiveOccurrences: integer("substantive_occurrences").default(0).notNull(),
    crossReferenceOccurrences: integer("cross_reference_occurrences").default(0).notNull(),
    subjective: boolean("subjective").default(true).notNull(),
    cocktailRelevance: text("cocktail_relevance"),
    proposedWeight: numeric("proposed_weight", { precision: 5, scale: 4 }),
    status: reviewStatus("status").default("source_supported_unreviewed").notNull(),
    reviewerNote: text("reviewer_note"),
    sourceFingerprint: varchar("source_fingerprint", { length: 64 }).notNull(),
    ...auditColumns,
  },
  (table) => [
    uniqueIndex("flavor_pair_candidates_source_pair_unique").on(table.sourceId, table.headingAId, table.headingBId),
    check("flavor_pair_candidates_order_check", sql`${table.headingAId}::text < ${table.headingBId}::text`),
    check("flavor_pair_candidates_weight_check", sql`${table.proposedWeight} is null or (${table.proposedWeight} >= -1 and ${table.proposedWeight} <= 1)`),
  ],
);

export const flavorPairOccurrences = pgTable(
  "flavor_pair_occurrences",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    candidateId: uuid("candidate_id").notNull().references(() => flavorPairCandidates.id, { onDelete: "cascade" }),
    snapshotId: uuid("snapshot_id").references(() => sourceSnapshots.id, { onDelete: "set null" }),
    physicalPage: integer("physical_page").notNull(),
    printedPage: text("printed_page"),
    headingRaw: text("heading_raw").notNull(),
    isCrossReference: boolean("is_cross_reference").default(false).notNull(),
    locatorFingerprint: varchar("locator_fingerprint", { length: 64 }).notNull(),
  },
  (table) => [
    uniqueIndex("flavor_pair_occurrences_locator_unique").on(table.candidateId, table.locatorFingerprint),
    check("flavor_pair_occurrences_page_check", sql`${table.physicalPage} > 0`),
  ],
);

export const flavorRelationships = pgTable(
  "flavor_relationships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ingredientAId: uuid("ingredient_a_id").notNull().references(() => ingredients.id, { onDelete: "cascade" }),
    ingredientBId: uuid("ingredient_b_id").notNull().references(() => ingredients.id, { onDelete: "cascade" }),
    type: flavorRelationshipType("type").notNull(),
    weight: numeric("weight", { precision: 5, scale: 4 }).notNull(),
    context: text("context"),
    preparationStateA: text("preparation_state_a"),
    preparationStateB: text("preparation_state_b"),
    confidence: confidenceLevel("confidence").default("unknown").notNull(),
    subjective: boolean("subjective").default(true).notNull(),
    status: reviewStatus("status").default("needs_review").notNull(),
    ...auditColumns,
  },
  (table) => [
    uniqueIndex("flavor_relationships_pair_type_unique").on(table.ingredientAId, table.ingredientBId, table.type),
    check("flavor_relationships_order_check", sql`${table.ingredientAId}::text < ${table.ingredientBId}::text`),
    check("flavor_relationships_weight_check", sql`${table.weight} >= -1 and ${table.weight} <= 1`),
  ],
);

export const flavorRelationshipEvidence = pgTable(
  "flavor_relationship_evidence",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    relationshipId: uuid("relationship_id").notNull().references(() => flavorRelationships.id, { onDelete: "cascade" }),
    citationId: uuid("citation_id").notNull().references(() => citations.id, { onDelete: "cascade" }),
    candidateId: uuid("candidate_id").references(() => flavorPairCandidates.id, { onDelete: "set null" }),
    note: text("note"),
    ...auditColumns,
  },
  (table) => [uniqueIndex("flavor_relationship_evidence_unique").on(table.relationshipId, table.citationId)],
);

export const cocktails = pgTable(
  "cocktails",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    summary: text("summary"),
    ...auditColumns,
  },
  (table) => [
    uniqueIndex("cocktails_slug_unique").on(table.slug),
    uniqueIndex("cocktails_normalized_name_unique").on(table.normalizedName),
    index("cocktails_name_trgm_idx").using("gin", table.name.op("gin_trgm_ops")),
  ],
);

export const cocktailAliases = pgTable(
  "cocktail_aliases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cocktailId: uuid("cocktail_id").notNull().references(() => cocktails.id, { onDelete: "cascade" }),
    alias: text("alias").notNull(),
    normalizedAlias: text("normalized_alias").notNull(),
    sourceId: uuid("source_id").references(() => sources.id, { onDelete: "set null" }),
    ...auditColumns,
  },
  (table) => [uniqueIndex("cocktail_aliases_normalized_unique").on(table.normalizedAlias)],
);

export const techniques = pgTable(
  "techniques",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    dilutionMin: numeric("dilution_min", { precision: 6, scale: 4 }),
    dilutionMax: numeric("dilution_max", { precision: 6, scale: 4 }),
    description: text("description"),
    ...auditColumns,
  },
  (table) => [uniqueIndex("techniques_slug_unique").on(table.slug)],
);

export const glassware = pgTable(
  "glassware",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    capacityMl: numeric("capacity_ml", { precision: 8, scale: 2 }),
    ...auditColumns,
  },
  (table) => [uniqueIndex("glassware_slug_unique").on(table.slug)],
);

export const iceStyles = pgTable(
  "ice_styles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    ...auditColumns,
  },
  (table) => [uniqueIndex("ice_styles_slug_unique").on(table.slug)],
);

export const cocktailFamilies = pgTable(
  "cocktail_families",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    parentId: uuid("parent_id").references((): AnyPgColumn => cocktailFamilies.id, { onDelete: "set null" }),
    ...auditColumns,
  },
  (table) => [uniqueIndex("cocktail_families_slug_unique").on(table.slug)],
);

export const garnishes = pgTable(
  "garnishes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    ingredientId: uuid("ingredient_id").references(() => ingredients.id, { onDelete: "set null" }),
    preparationState: text("preparation_state"),
    description: text("description"),
    ...auditColumns,
  },
  (table) => [uniqueIndex("garnishes_slug_unique").on(table.slug)],
);

export const cocktailFormulations = pgTable(
  "cocktail_formulations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cocktailId: uuid("cocktail_id").notNull().references(() => cocktails.id, { onDelete: "cascade" }),
    sourceId: uuid("source_id").references(() => sources.id, { onDelete: "set null" }),
    sourceLocator: text("source_locator"),
    sourceCategory: ibaCategory("source_category"),
    familyId: uuid("family_id").references(() => cocktailFamilies.id, { onDelete: "set null" }),
    versionLabel: text("version_label").notNull(),
    fingerprint: varchar("fingerprint", { length: 64 }).notNull(),
    status: formulationStatus("status").default("review").notNull(),
    methodRaw: text("method_raw"),
    garnishRaw: text("garnish_raw"),
    notesRaw: text("notes_raw"),
    imageSourceUrl: text("image_source_url"),
    videoUrl: text("video_url"),
    techniqueId: uuid("technique_id").references(() => techniques.id, { onDelete: "set null" }),
    glasswareId: uuid("glassware_id").references(() => glassware.id, { onDelete: "set null" }),
    iceStyleId: uuid("ice_style_id").references(() => iceStyles.id, { onDelete: "set null" }),
    estimatedFinalVolumeMl: numeric("estimated_final_volume_ml", { precision: 9, scale: 3 }),
    estimatedAbv: numeric("estimated_abv", { precision: 6, scale: 3 }),
    confidence: confidenceLevel("confidence").default("unknown").notNull(),
    reviewStatus: reviewStatus("review_status").default("needs_review").notNull(),
    supersedesId: uuid("supersedes_id").references((): AnyPgColumn => cocktailFormulations.id, { onDelete: "set null" }),
    ...auditColumns,
  },
  (table) => [
    uniqueIndex("cocktail_formulations_source_locator_fingerprint_unique").on(table.sourceId, table.sourceLocator, table.fingerprint),
    index("cocktail_formulations_cocktail_idx").on(table.cocktailId),
  ],
);

export const formulationComponents = pgTable(
  "formulation_components",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    formulationId: uuid("formulation_id").notNull().references(() => cocktailFormulations.id, { onDelete: "cascade" }),
    ordinal: integer("ordinal").notNull(),
    ingredientId: uuid("ingredient_id").references(() => ingredients.id, { onDelete: "set null" }),
    ingredientRaw: text("ingredient_raw").notNull(),
    ingredientNormalized: text("ingredient_normalized"),
    quantityKind: quantityKind("quantity_kind").notNull(),
    quantityMin: numeric("quantity_min", { precision: 10, scale: 4 }),
    quantityMax: numeric("quantity_max", { precision: 10, scale: 4 }),
    unitRaw: text("unit_raw"),
    unitNormalized: text("unit_normalized"),
    amountMl: numeric("amount_ml", { precision: 10, scale: 4 }),
    optional: boolean("optional").default(false).notNull(),
    preparationNote: text("preparation_note"),
    roleId: uuid("role_id").references(() => roles.id, { onDelete: "set null" }),
    sourceLineRaw: text("source_line_raw").notNull(),
    reviewStatus: reviewStatus("review_status").default("needs_review").notNull(),
    ...auditColumns,
  },
  (table) => [
    uniqueIndex("formulation_components_ordinal_unique").on(table.formulationId, table.ordinal),
    check("formulation_components_quantity_range_check", sql`${table.quantityMin} is null or ${table.quantityMax} is null or ${table.quantityMin} <= ${table.quantityMax}`),
  ],
);

export const formulationSteps = pgTable(
  "formulation_steps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    formulationId: uuid("formulation_id").notNull().references(() => cocktailFormulations.id, { onDelete: "cascade" }),
    ordinal: integer("ordinal").notNull(),
    instruction: text("instruction").notNull(),
    techniqueId: uuid("technique_id").references(() => techniques.id, { onDelete: "set null" }),
    ...auditColumns,
  },
  (table) => [uniqueIndex("formulation_steps_ordinal_unique").on(table.formulationId, table.ordinal)],
);

export const formulationGarnishes = pgTable(
  "formulation_garnishes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    formulationId: uuid("formulation_id").notNull().references(() => cocktailFormulations.id, { onDelete: "cascade" }),
    ordinal: integer("ordinal").notNull(),
    garnishId: uuid("garnish_id").references(() => garnishes.id, { onDelete: "set null" }),
    garnishRaw: text("garnish_raw").notNull(),
    ingredientId: uuid("ingredient_id").references(() => ingredients.id, { onDelete: "set null" }),
    optional: boolean("optional").default(false).notNull(),
    ...auditColumns,
  },
  (table) => [uniqueIndex("formulation_garnishes_ordinal_unique").on(table.formulationId, table.ordinal)],
);

export const preparations = pgTable(
  "preparations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    outputIngredientId: uuid("output_ingredient_id").references(() => ingredients.id, { onDelete: "set null" }),
    yieldAmount: numeric("yield_amount", { precision: 10, scale: 3 }),
    yieldUnit: text("yield_unit"),
    storageNote: text("storage_note"),
    sourceId: uuid("source_id").references(() => sources.id, { onDelete: "set null" }),
    status: reviewStatus("status").default("needs_review").notNull(),
    ...auditColumns,
  },
  (table) => [uniqueIndex("preparations_slug_unique").on(table.slug)],
);

export const preparationComponents = pgTable(
  "preparation_components",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    preparationId: uuid("preparation_id").notNull().references(() => preparations.id, { onDelete: "cascade" }),
    ordinal: integer("ordinal").notNull(),
    ingredientId: uuid("ingredient_id").references(() => ingredients.id, { onDelete: "restrict" }),
    nestedPreparationId: uuid("nested_preparation_id").references(() => preparations.id, { onDelete: "restrict" }),
    ingredientRaw: text("ingredient_raw").notNull(),
    amount: numeric("amount", { precision: 10, scale: 4 }),
    unit: text("unit"),
    note: text("note"),
  },
  (table) => [
    uniqueIndex("preparation_components_ordinal_unique").on(table.preparationId, table.ordinal),
    check("preparation_components_target_check", sql`num_nonnulls(${table.ingredientId}, ${table.nestedPreparationId}) <= 1`),
  ],
);

export const preparationSteps = pgTable(
  "preparation_steps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    preparationId: uuid("preparation_id").notNull().references(() => preparations.id, { onDelete: "cascade" }),
    ordinal: integer("ordinal").notNull(),
    instruction: text("instruction").notNull(),
  },
  (table) => [uniqueIndex("preparation_steps_ordinal_unique").on(table.preparationId, table.ordinal)],
);

export const archetypes = pgTable(
  "archetypes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    version: integer("version").notNull(),
    parentId: uuid("parent_id").references((): AnyPgColumn => archetypes.id, { onDelete: "set null" }),
    description: text("description"),
    ruleSnapshot: jsonb("rule_snapshot").$type<Record<string, unknown>>().default({}).notNull(),
    active: boolean("active").default(true).notNull(),
    ...auditColumns,
  },
  (table) => [uniqueIndex("archetypes_slug_version_unique").on(table.slug, table.version)],
);

export const archetypeRoles = pgTable(
  "archetype_roles",
  {
    archetypeId: uuid("archetype_id").notNull().references(() => archetypes.id, { onDelete: "cascade" }),
    roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
    requirement: text("requirement").notNull(),
    minCount: integer("min_count").default(0).notNull(),
    maxCount: integer("max_count"),
    weight: numeric("weight", { precision: 6, scale: 4 }).default("1").notNull(),
  },
  (table) => [primaryKey({ columns: [table.archetypeId, table.roleId] })],
);

export const archetypeRatioRules = pgTable(
  "archetype_ratio_rules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    archetypeId: uuid("archetype_id").notNull().references(() => archetypes.id, { onDelete: "cascade" }),
    roleId: uuid("role_id").references(() => roles.id, { onDelete: "cascade" }),
    metric: text("metric").notNull(),
    hardMin: numeric("hard_min", { precision: 10, scale: 4 }),
    targetMin: numeric("target_min", { precision: 10, scale: 4 }),
    targetMax: numeric("target_max", { precision: 10, scale: 4 }),
    hardMax: numeric("hard_max", { precision: 10, scale: 4 }),
    unit: text("unit"),
    heuristic: boolean("heuristic").default(true).notNull(),
    citationId: uuid("citation_id").references(() => citations.id, { onDelete: "set null" }),
    ...auditColumns,
  },
  (table) => [index("archetype_ratio_rules_archetype_idx").on(table.archetypeId)],
);

export const generatorVersions = pgTable(
  "generator_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    version: text("version").notNull(),
    algorithmSha256: varchar("algorithm_sha256", { length: 64 }).notNull(),
    configSnapshot: jsonb("config_snapshot").$type<Record<string, unknown>>().notNull(),
    active: boolean("active").default(false).notNull(),
    ...auditColumns,
  },
  (table) => [uniqueIndex("generator_versions_version_unique").on(table.version)],
);

export const datasetVersions = pgTable(
  "dataset_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    version: text("version").notNull(),
    manifestSha256: varchar("manifest_sha256", { length: 64 }).notNull(),
    manifest: jsonb("manifest").$type<Record<string, unknown>>().notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    ...auditColumns,
  },
  (table) => [uniqueIndex("dataset_versions_version_unique").on(table.version)],
);

export const ibaImportStaging = pgTable(
  "iba_import_staging",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    runId: uuid("run_id").notNull().references(() => importRuns.id, { onDelete: "cascade" }),
    sourceUrl: text("source_url").notNull(),
    canonicalUrl: text("canonical_url").notNull(),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    category: ibaCategory("category").notNull(),
    sourceFingerprint: varchar("source_fingerprint", { length: 64 }).notNull(),
    formulationFingerprint: varchar("formulation_fingerprint", { length: 64 }).notNull(),
    parsedPayload: jsonb("parsed_payload").$type<Record<string, unknown>>().notNull(),
    issueCount: integer("issue_count").default(0).notNull(),
    status: reviewStatus("status").default("needs_review").notNull(),
    persistedFormulationId: uuid("persisted_formulation_id").references(() => cocktailFormulations.id, { onDelete: "set null" }),
    ...auditColumns,
  },
  (table) => [
    uniqueIndex("iba_import_staging_run_url_unique").on(table.runId, table.canonicalUrl),
    index("iba_import_staging_formulation_fingerprint_idx").on(table.formulationFingerprint),
  ],
);

export const substitutions = pgTable(
  "substitutions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ingredientId: uuid("ingredient_id").notNull().references(() => ingredients.id, { onDelete: "cascade" }),
    substituteIngredientId: uuid("substitute_ingredient_id").notNull().references(() => ingredients.id, { onDelete: "cascade" }),
    context: text("context").default("general").notNull(),
    ratio: numeric("ratio", { precision: 8, scale: 4 }).default("1").notNull(),
    directionNote: text("direction_note"),
    confidence: confidenceLevel("confidence").default("unknown").notNull(),
    status: reviewStatus("status").default("needs_review").notNull(),
    sourceId: uuid("source_id").references(() => sources.id, { onDelete: "set null" }),
    ...auditColumns,
  },
  (table) => [
    uniqueIndex("substitutions_endpoints_context_unique").on(table.ingredientId, table.substituteIngredientId, table.context),
    index("substitutions_substitute_idx").on(table.substituteIngredientId),
    check("substitutions_distinct_endpoints_check", sql`${table.ingredientId} <> ${table.substituteIngredientId}`),
    check("substitutions_ratio_check", sql`${table.ratio} > 0`),
  ],
);

export const substitutionAdjustments = pgTable(
  "substitution_adjustments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    substitutionId: uuid("substitution_id").notNull().references(() => substitutions.id, { onDelete: "cascade" }),
    metric: text("metric").notNull(),
    delta: numeric("delta", { precision: 10, scale: 4 }),
    instruction: text("instruction"),
    ...auditColumns,
  },
  (table) => [uniqueIndex("substitution_adjustments_metric_unique").on(table.substitutionId, table.metric)],
);

export const generationRecords = pgTable(
  "generation_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    publicId: varchar("public_id", { length: 32 }).notNull(),
    name: text("name").notNull(),
    description: text("description"),
    whyThisWorks: text("why_this_works"),
    seed: text("seed").notNull(),
    requestFingerprint: varchar("request_fingerprint", { length: 64 }).notNull(),
    generatorVersionId: uuid("generator_version_id").notNull().references(() => generatorVersions.id, { onDelete: "restrict" }),
    datasetVersionId: uuid("dataset_version_id").notNull().references(() => datasetVersions.id, { onDelete: "restrict" }),
    archetypeId: uuid("archetype_id").references(() => archetypes.id, { onDelete: "set null" }),
    savedFormulationId: uuid("saved_formulation_id").references(() => cocktailFormulations.id, { onDelete: "set null" }),
    constraints: jsonb("constraints").$type<Record<string, unknown>>().notNull(),
    trace: jsonb("trace").$type<Record<string, unknown>>().notNull(),
    score: numeric("score", { precision: 7, scale: 3 }).notNull(),
    confidence: confidenceLevel("confidence").default("unknown").notNull(),
    status: generationStatus("status").default("candidate").notNull(),
    ownerKey: text("owner_key"),
    ...auditColumns,
  },
  (table) => [
    uniqueIndex("generation_records_public_id_unique").on(table.publicId),
    uniqueIndex("generation_records_replay_unique").on(
      table.generatorVersionId,
      table.datasetVersionId,
      table.seed,
      table.requestFingerprint,
    ),
    index("generation_records_owner_created_idx").on(table.ownerKey, table.createdAt),
    check("generation_records_score_check", sql`${table.score} >= 0 and ${table.score} <= 100`),
  ],
);

export const generatedComponents = pgTable(
  "generated_components",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    generationRecordId: uuid("generation_record_id").notNull().references(() => generationRecords.id, { onDelete: "cascade" }),
    ordinal: integer("ordinal").notNull(),
    ingredientId: uuid("ingredient_id").references(() => ingredients.id, { onDelete: "set null" }),
    preparationId: uuid("preparation_id").references(() => preparations.id, { onDelete: "set null" }),
    roleId: uuid("role_id").references(() => roles.id, { onDelete: "set null" }),
    nameSnapshot: text("name_snapshot").notNull(),
    amount: numeric("amount", { precision: 10, scale: 4 }).notNull(),
    unit: text("unit").notNull(),
    locked: boolean("locked").default(false).notNull(),
    contributionTrace: jsonb("contribution_trace").$type<Record<string, unknown>>().default({}).notNull(),
    ...auditColumns,
  },
  (table) => [
    uniqueIndex("generated_components_ordinal_unique").on(table.generationRecordId, table.ordinal),
    check("generated_components_target_check", sql`num_nonnulls(${table.ingredientId}, ${table.preparationId}) = 1`),
    check("generated_components_amount_check", sql`${table.amount} > 0`),
  ],
);

export const bartenderFeedback = pgTable(
  "bartender_feedback",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    generationRecordId: uuid("generation_record_id").notNull().references(() => generationRecords.id, { onDelete: "cascade" }),
    ownerKey: text("owner_key"),
    verdict: feedbackVerdict("verdict").default("untested").notNull(),
    rating: integer("rating"),
    balanceRatings: jsonb("balance_ratings").$type<Record<string, number>>().default({}).notNull(),
    note: text("note"),
    testedAt: timestamp("tested_at", { withTimezone: true }),
    ...auditColumns,
  },
  (table) => [
    index("bartender_feedback_generation_idx").on(table.generationRecordId, table.createdAt),
    check("bartender_feedback_rating_check", sql`${table.rating} is null or (${table.rating} >= 1 and ${table.rating} <= 5)`),
  ],
);

export const barInventories = pgTable(
  "bar_inventories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull(),
    name: text("name").notNull(),
    isDefault: boolean("is_default").default(false).notNull(),
    ...auditColumns,
  },
  (table) => [uniqueIndex("bar_inventories_owner_name_unique").on(table.ownerKey, table.name)],
);

export const barInventoryItems = pgTable(
  "bar_inventory_items",
  {
    inventoryId: uuid("inventory_id").notNull().references(() => barInventories.id, { onDelete: "cascade" }),
    ingredientId: uuid("ingredient_id").notNull().references(() => ingredients.id, { onDelete: "cascade" }),
    available: boolean("available").default(true).notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 4 }),
    unit: text("unit"),
    note: text("note"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.inventoryId, table.ingredientId] }),
    index("bar_inventory_items_ingredient_idx").on(table.ingredientId),
    check("bar_inventory_items_quantity_check", sql`${table.quantity} is null or ${table.quantity} >= 0`),
  ],
);

export const tags = pgTable(
  "tags",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    ...auditColumns,
  },
  (table) => [uniqueIndex("tags_slug_unique").on(table.slug)],
);

export const cocktailTags = pgTable(
  "cocktail_tags",
  {
    cocktailId: uuid("cocktail_id").notNull().references(() => cocktails.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.cocktailId, table.tagId] })],
);

export const ingredientTags = pgTable(
  "ingredient_tags",
  {
    ingredientId: uuid("ingredient_id").notNull().references(() => ingredients.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.ingredientId, table.tagId] })],
);

export const favorites = pgTable(
  "favorites",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull(),
    cocktailId: uuid("cocktail_id").references(() => cocktails.id, { onDelete: "cascade" }),
    generationRecordId: uuid("generation_record_id").references(() => generationRecords.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("favorites_owner_cocktail_unique").on(table.ownerKey, table.cocktailId),
    uniqueIndex("favorites_owner_generation_unique").on(table.ownerKey, table.generationRecordId),
    check("favorites_target_check", sql`num_nonnulls(${table.cocktailId}, ${table.generationRecordId}) = 1`),
  ],
);

export const collections = pgTable(
  "collections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    ...auditColumns,
  },
  (table) => [uniqueIndex("collections_owner_slug_unique").on(table.ownerKey, table.slug)],
);

export const collectionItems = pgTable(
  "collection_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    collectionId: uuid("collection_id").notNull().references(() => collections.id, { onDelete: "cascade" }),
    ordinal: integer("ordinal").notNull(),
    cocktailId: uuid("cocktail_id").references(() => cocktails.id, { onDelete: "cascade" }),
    generationRecordId: uuid("generation_record_id").references(() => generationRecords.id, { onDelete: "cascade" }),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("collection_items_ordinal_unique").on(table.collectionId, table.ordinal),
    check("collection_items_target_check", sql`num_nonnulls(${table.cocktailId}, ${table.generationRecordId}) = 1`),
  ],
);

export const personalNotes = pgTable(
  "personal_notes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull(),
    cocktailId: uuid("cocktail_id").references(() => cocktails.id, { onDelete: "cascade" }),
    ingredientId: uuid("ingredient_id").references(() => ingredients.id, { onDelete: "cascade" }),
    generationRecordId: uuid("generation_record_id").references(() => generationRecords.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    ...auditColumns,
  },
  (table) => [
    index("personal_notes_owner_created_idx").on(table.ownerKey, table.createdAt),
    check(
      "personal_notes_target_check",
      sql`num_nonnulls(${table.cocktailId}, ${table.ingredientId}, ${table.generationRecordId}) = 1`,
    ),
  ],
);
