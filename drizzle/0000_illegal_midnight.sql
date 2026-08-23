CREATE EXTENSION IF NOT EXISTS "pg_trgm";--> statement-breakpoint
CREATE TYPE "public"."claim_certainty" AS ENUM('unknown', 'disputed', 'probable', 'confirmed');--> statement-breakpoint
CREATE TYPE "public"."confidence_level" AS ENUM('unknown', 'low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "public"."feedback_verdict" AS ENUM('untested', 'needs_work', 'good', 'excellent');--> statement-breakpoint
CREATE TYPE "public"."flavor_relationship_type" AS ENUM('complementary', 'contrasting', 'bridge', 'common_pairing', 'unusual_established', 'problematic', 'context_dependent');--> statement-breakpoint
CREATE TYPE "public"."formulation_status" AS ENUM('draft', 'review', 'published', 'superseded');--> statement-breakpoint
CREATE TYPE "public"."generation_status" AS ENUM('candidate', 'saved', 'served', 'archived');--> statement-breakpoint
CREATE TYPE "public"."iba_category" AS ENUM('the_unforgettables', 'contemporary_classics', 'new_era', 'other');--> statement-breakpoint
CREATE TYPE "public"."import_item_status" AS ENUM('discovered', 'fetched', 'parsed', 'staged', 'persisted', 'skipped', 'failed');--> statement-breakpoint
CREATE TYPE "public"."import_kind" AS ENUM('iba', 'flavor_pdf', 'seed', 'manual');--> statement-breakpoint
CREATE TYPE "public"."import_run_status" AS ENUM('running', 'succeeded', 'partial', 'failed');--> statement-breakpoint
CREATE TYPE "public"."issue_severity" AS ENUM('info', 'warning', 'error');--> statement-breakpoint
CREATE TYPE "public"."quantity_kind" AS ENUM('exact', 'range', 'count', 'to_taste', 'top_up', 'unspecified');--> statement-breakpoint
CREATE TYPE "public"."review_status" AS ENUM('source_supported_unreviewed', 'needs_review', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."source_kind" AS ENUM('website', 'pdf', 'book', 'manual', 'generated');--> statement-breakpoint
CREATE TABLE "allergens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "archetype_ratio_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"archetype_id" uuid NOT NULL,
	"role_id" uuid,
	"metric" text NOT NULL,
	"hard_min" numeric(10, 4),
	"target_min" numeric(10, 4),
	"target_max" numeric(10, 4),
	"hard_max" numeric(10, 4),
	"unit" text,
	"heuristic" boolean DEFAULT true NOT NULL,
	"citation_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "archetype_roles" (
	"archetype_id" uuid NOT NULL,
	"role_id" uuid NOT NULL,
	"requirement" text NOT NULL,
	"min_count" integer DEFAULT 0 NOT NULL,
	"max_count" integer,
	"weight" numeric(6, 4) DEFAULT '1' NOT NULL,
	CONSTRAINT "archetype_roles_archetype_id_role_id_pk" PRIMARY KEY("archetype_id","role_id")
);
--> statement-breakpoint
CREATE TABLE "archetypes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"version" integer NOT NULL,
	"parent_id" uuid,
	"description" text,
	"rule_snapshot" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bar_inventories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_key" text NOT NULL,
	"name" text NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bar_inventory_items" (
	"inventory_id" uuid NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"available" boolean DEFAULT true NOT NULL,
	"quantity" numeric(12, 4),
	"unit" text,
	"note" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bar_inventory_items_inventory_id_ingredient_id_pk" PRIMARY KEY("inventory_id","ingredient_id"),
	CONSTRAINT "bar_inventory_items_quantity_check" CHECK ("bar_inventory_items"."quantity" is null or "bar_inventory_items"."quantity" >= 0)
);
--> statement-breakpoint
CREATE TABLE "bartender_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"generation_record_id" uuid NOT NULL,
	"owner_key" text,
	"verdict" "feedback_verdict" DEFAULT 'untested' NOT NULL,
	"rating" integer,
	"balance_ratings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"note" text,
	"tested_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bartender_feedback_rating_check" CHECK ("bartender_feedback"."rating" is null or ("bartender_feedback"."rating" >= 1 and "bartender_feedback"."rating" <= 5))
);
--> statement-breakpoint
CREATE TABLE "citations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_id" uuid NOT NULL,
	"snapshot_id" uuid,
	"locator" text NOT NULL,
	"label" text,
	"accessed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "claims" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"claim_type" text NOT NULL,
	"claim_text" text NOT NULL,
	"certainty" "claim_certainty" DEFAULT 'unknown' NOT NULL,
	"citation_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cocktail_aliases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cocktail_id" uuid NOT NULL,
	"alias" text NOT NULL,
	"normalized_alias" text NOT NULL,
	"source_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cocktail_families" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"parent_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cocktail_formulations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cocktail_id" uuid NOT NULL,
	"source_id" uuid,
	"source_locator" text,
	"source_category" "iba_category",
	"family_id" uuid,
	"version_label" text NOT NULL,
	"fingerprint" varchar(64) NOT NULL,
	"status" "formulation_status" DEFAULT 'review' NOT NULL,
	"method_raw" text,
	"garnish_raw" text,
	"notes_raw" text,
	"image_source_url" text,
	"video_url" text,
	"technique_id" uuid,
	"glassware_id" uuid,
	"ice_style_id" uuid,
	"estimated_final_volume_ml" numeric(9, 3),
	"estimated_abv" numeric(6, 3),
	"confidence" "confidence_level" DEFAULT 'unknown' NOT NULL,
	"review_status" "review_status" DEFAULT 'needs_review' NOT NULL,
	"supersedes_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cocktail_tags" (
	"cocktail_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "cocktail_tags_cocktail_id_tag_id_pk" PRIMARY KEY("cocktail_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "cocktails" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"summary" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "collection_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"collection_id" uuid NOT NULL,
	"ordinal" integer NOT NULL,
	"cocktail_id" uuid,
	"generation_record_id" uuid,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "collection_items_target_check" CHECK (num_nonnulls("collection_items"."cocktail_id", "collection_items"."generation_record_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "collections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_key" text NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dataset_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version" text NOT NULL,
	"manifest_sha256" varchar(64) NOT NULL,
	"manifest" jsonb NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "favorites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_key" text NOT NULL,
	"cocktail_id" uuid,
	"generation_record_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "favorites_target_check" CHECK (num_nonnulls("favorites"."cocktail_id", "favorites"."generation_record_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "flavor_families" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"ordinal" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "flavor_headings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"family_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"ordinal" integer NOT NULL,
	"is_composite" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "flavor_pair_candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_id" uuid NOT NULL,
	"heading_a_id" uuid NOT NULL,
	"heading_b_id" uuid NOT NULL,
	"substantive_occurrences" integer DEFAULT 0 NOT NULL,
	"cross_reference_occurrences" integer DEFAULT 0 NOT NULL,
	"subjective" boolean DEFAULT true NOT NULL,
	"cocktail_relevance" text,
	"proposed_weight" numeric(5, 4),
	"status" "review_status" DEFAULT 'source_supported_unreviewed' NOT NULL,
	"reviewer_note" text,
	"source_fingerprint" varchar(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "flavor_pair_candidates_order_check" CHECK ("flavor_pair_candidates"."heading_a_id"::text < "flavor_pair_candidates"."heading_b_id"::text),
	CONSTRAINT "flavor_pair_candidates_weight_check" CHECK ("flavor_pair_candidates"."proposed_weight" is null or ("flavor_pair_candidates"."proposed_weight" >= -1 and "flavor_pair_candidates"."proposed_weight" <= 1))
);
--> statement-breakpoint
CREATE TABLE "flavor_pair_occurrences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"snapshot_id" uuid,
	"physical_page" integer NOT NULL,
	"printed_page" text,
	"heading_raw" text NOT NULL,
	"is_cross_reference" boolean DEFAULT false NOT NULL,
	"locator_fingerprint" varchar(64) NOT NULL,
	CONSTRAINT "flavor_pair_occurrences_page_check" CHECK ("flavor_pair_occurrences"."physical_page" > 0)
);
--> statement-breakpoint
CREATE TABLE "flavor_relationship_evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"relationship_id" uuid NOT NULL,
	"citation_id" uuid NOT NULL,
	"candidate_id" uuid,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "flavor_relationships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ingredient_a_id" uuid NOT NULL,
	"ingredient_b_id" uuid NOT NULL,
	"type" "flavor_relationship_type" NOT NULL,
	"weight" numeric(5, 4) NOT NULL,
	"context" text,
	"preparation_state_a" text,
	"preparation_state_b" text,
	"confidence" "confidence_level" DEFAULT 'unknown' NOT NULL,
	"subjective" boolean DEFAULT true NOT NULL,
	"status" "review_status" DEFAULT 'needs_review' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "flavor_relationships_order_check" CHECK ("flavor_relationships"."ingredient_a_id"::text < "flavor_relationships"."ingredient_b_id"::text),
	CONSTRAINT "flavor_relationships_weight_check" CHECK ("flavor_relationships"."weight" >= -1 and "flavor_relationships"."weight" <= 1)
);
--> statement-breakpoint
CREATE TABLE "formulation_components" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"formulation_id" uuid NOT NULL,
	"ordinal" integer NOT NULL,
	"ingredient_id" uuid,
	"ingredient_raw" text NOT NULL,
	"ingredient_normalized" text,
	"quantity_kind" "quantity_kind" NOT NULL,
	"quantity_min" numeric(10, 4),
	"quantity_max" numeric(10, 4),
	"unit_raw" text,
	"unit_normalized" text,
	"amount_ml" numeric(10, 4),
	"optional" boolean DEFAULT false NOT NULL,
	"preparation_note" text,
	"role_id" uuid,
	"source_line_raw" text NOT NULL,
	"review_status" "review_status" DEFAULT 'needs_review' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "formulation_components_quantity_range_check" CHECK ("formulation_components"."quantity_min" is null or "formulation_components"."quantity_max" is null or "formulation_components"."quantity_min" <= "formulation_components"."quantity_max")
);
--> statement-breakpoint
CREATE TABLE "formulation_garnishes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"formulation_id" uuid NOT NULL,
	"ordinal" integer NOT NULL,
	"garnish_id" uuid,
	"garnish_raw" text NOT NULL,
	"ingredient_id" uuid,
	"optional" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "formulation_steps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"formulation_id" uuid NOT NULL,
	"ordinal" integer NOT NULL,
	"instruction" text NOT NULL,
	"technique_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "garnishes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"ingredient_id" uuid,
	"preparation_state" text,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "generated_components" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"generation_record_id" uuid NOT NULL,
	"ordinal" integer NOT NULL,
	"ingredient_id" uuid,
	"preparation_id" uuid,
	"role_id" uuid,
	"name_snapshot" text NOT NULL,
	"amount" numeric(10, 4) NOT NULL,
	"unit" text NOT NULL,
	"locked" boolean DEFAULT false NOT NULL,
	"contribution_trace" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "generated_components_target_check" CHECK (num_nonnulls("generated_components"."ingredient_id", "generated_components"."preparation_id") = 1),
	CONSTRAINT "generated_components_amount_check" CHECK ("generated_components"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "generation_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"public_id" varchar(32) NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"why_this_works" text,
	"seed" text NOT NULL,
	"request_fingerprint" varchar(64) NOT NULL,
	"generator_version_id" uuid NOT NULL,
	"dataset_version_id" uuid NOT NULL,
	"archetype_id" uuid,
	"saved_formulation_id" uuid,
	"constraints" jsonb NOT NULL,
	"trace" jsonb NOT NULL,
	"score" numeric(7, 3) NOT NULL,
	"confidence" "confidence_level" DEFAULT 'unknown' NOT NULL,
	"status" "generation_status" DEFAULT 'candidate' NOT NULL,
	"owner_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "generation_records_score_check" CHECK ("generation_records"."score" >= 0 and "generation_records"."score" <= 100)
);
--> statement-breakpoint
CREATE TABLE "generator_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version" text NOT NULL,
	"algorithm_sha256" varchar(64) NOT NULL,
	"config_snapshot" jsonb NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glassware" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"capacity_ml" numeric(8, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "iba_import_staging" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"source_url" text NOT NULL,
	"canonical_url" text NOT NULL,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"category" "iba_category" NOT NULL,
	"source_fingerprint" varchar(64) NOT NULL,
	"formulation_fingerprint" varchar(64) NOT NULL,
	"parsed_payload" jsonb NOT NULL,
	"issue_count" integer DEFAULT 0 NOT NULL,
	"status" "review_status" DEFAULT 'needs_review' NOT NULL,
	"persisted_formulation_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ice_styles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_issues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"item_id" uuid,
	"severity" "issue_severity" NOT NULL,
	"code" text NOT NULL,
	"field" text,
	"message" text NOT NULL,
	"raw_value" text,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" "review_status" DEFAULT 'needs_review' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"external_key" text NOT NULL,
	"source_locator" text NOT NULL,
	"status" "import_item_status" NOT NULL,
	"source_fingerprint" varchar(64),
	"normalized_fingerprint" varchar(64),
	"snapshot_id" uuid,
	"raw_payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"normalized_payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"persisted_entity_type" text,
	"persisted_entity_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "import_kind" NOT NULL,
	"status" "import_run_status" DEFAULT 'running' NOT NULL,
	"source_id" uuid,
	"importer_version" text NOT NULL,
	"input_locator" text NOT NULL,
	"options" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"report" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ingredient_aliases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"alias" text NOT NULL,
	"normalized_alias" text NOT NULL,
	"locale" text,
	"source_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ingredient_allergens" (
	"ingredient_id" uuid NOT NULL,
	"allergen_id" uuid NOT NULL,
	"may_contain" boolean DEFAULT false NOT NULL,
	"note" text,
	CONSTRAINT "ingredient_allergens_ingredient_id_allergen_id_pk" PRIMARY KEY("ingredient_id","allergen_id")
);
--> statement-breakpoint
CREATE TABLE "ingredient_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"parent_id" uuid,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ingredient_flavor_headings" (
	"heading_id" uuid NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"mapping_kind" text DEFAULT 'exact' NOT NULL,
	"confidence" "confidence_level" DEFAULT 'unknown' NOT NULL,
	"status" "review_status" DEFAULT 'needs_review' NOT NULL,
	CONSTRAINT "ingredient_flavor_headings_heading_id_ingredient_id_pk" PRIMARY KEY("heading_id","ingredient_id")
);
--> statement-breakpoint
CREATE TABLE "ingredient_roles" (
	"ingredient_id" uuid NOT NULL,
	"role_id" uuid NOT NULL,
	"weight" numeric(5, 4) DEFAULT '1' NOT NULL,
	"confidence" "confidence_level" DEFAULT 'unknown' NOT NULL,
	"source_id" uuid,
	CONSTRAINT "ingredient_roles_ingredient_id_role_id_pk" PRIMARY KEY("ingredient_id","role_id"),
	CONSTRAINT "ingredient_roles_weight_check" CHECK ("ingredient_roles"."weight" >= 0 and "ingredient_roles"."weight" <= 1)
);
--> statement-breakpoint
CREATE TABLE "ingredient_tags" (
	"ingredient_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "ingredient_tags_ingredient_id_tag_id_pk" PRIMARY KEY("ingredient_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "ingredients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"category_id" uuid,
	"parent_id" uuid,
	"preparation_state" text,
	"abv_min" numeric(6, 3),
	"abv_max" numeric(6, 3),
	"density_g_per_ml" numeric(7, 4),
	"brix" numeric(6, 3),
	"titratable_acidity_g_per_l" numeric(8, 3),
	"ph" numeric(4, 2),
	"bitterness" numeric(6, 3),
	"salinity_g_per_l" numeric(8, 3),
	"viscosity_mpa_s" numeric(10, 3),
	"carbonation_volumes" numeric(5, 2),
	"fat_g_per_100_ml" numeric(8, 3),
	"protein_g_per_100_ml" numeric(8, 3),
	"body_score" numeric(5, 3),
	"aroma_score" numeric(5, 3),
	"color_hex" varchar(7),
	"storage_note" text,
	"seasonality" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"dietary" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"confidence" "confidence_level" DEFAULT 'unknown' NOT NULL,
	"status" "review_status" DEFAULT 'needs_review' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ingredients_abv_range_check" CHECK ("ingredients"."abv_min" is null or "ingredients"."abv_max" is null or "ingredients"."abv_min" <= "ingredients"."abv_max"),
	CONSTRAINT "ingredients_ph_check" CHECK ("ingredients"."ph" is null or ("ingredients"."ph" >= 0 and "ingredients"."ph" <= 14))
);
--> statement-breakpoint
CREATE TABLE "personal_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_key" text NOT NULL,
	"cocktail_id" uuid,
	"ingredient_id" uuid,
	"generation_record_id" uuid,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "personal_notes_target_check" CHECK (num_nonnulls("personal_notes"."cocktail_id", "personal_notes"."ingredient_id", "personal_notes"."generation_record_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "preparation_components" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"preparation_id" uuid NOT NULL,
	"ordinal" integer NOT NULL,
	"ingredient_id" uuid,
	"nested_preparation_id" uuid,
	"ingredient_raw" text NOT NULL,
	"amount" numeric(10, 4),
	"unit" text,
	"note" text,
	CONSTRAINT "preparation_components_target_check" CHECK (num_nonnulls("preparation_components"."ingredient_id", "preparation_components"."nested_preparation_id") <= 1)
);
--> statement-breakpoint
CREATE TABLE "preparation_steps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"preparation_id" uuid NOT NULL,
	"ordinal" integer NOT NULL,
	"instruction" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "preparations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"output_ingredient_id" uuid,
	"yield_amount" numeric(10, 3),
	"yield_unit" text,
	"storage_note" text,
	"source_id" uuid,
	"status" "review_status" DEFAULT 'needs_review' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"decision" "review_status" NOT NULL,
	"reviewer" text NOT NULL,
	"note" text,
	"patch" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"decided_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_id" uuid,
	"locator" text NOT NULL,
	"content_type" text NOT NULL,
	"content_sha256" varchar(64) NOT NULL,
	"raw_content" text,
	"byte_length" integer NOT NULL,
	"http_status" integer,
	"response_headers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"retrieved_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "source_kind" NOT NULL,
	"name" text NOT NULL,
	"canonical_url" text,
	"publisher" text,
	"edition" text,
	"published_at" timestamp with time zone,
	"license_note" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "substitution_adjustments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"substitution_id" uuid NOT NULL,
	"metric" text NOT NULL,
	"delta" numeric(10, 4),
	"instruction" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "substitutions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"substitute_ingredient_id" uuid NOT NULL,
	"context" text DEFAULT 'general' NOT NULL,
	"ratio" numeric(8, 4) DEFAULT '1' NOT NULL,
	"direction_note" text,
	"confidence" "confidence_level" DEFAULT 'unknown' NOT NULL,
	"status" "review_status" DEFAULT 'needs_review' NOT NULL,
	"source_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "substitutions_distinct_endpoints_check" CHECK ("substitutions"."ingredient_id" <> "substitutions"."substitute_ingredient_id"),
	CONSTRAINT "substitutions_ratio_check" CHECK ("substitutions"."ratio" > 0)
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "techniques" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"dilution_min" numeric(6, 4),
	"dilution_max" numeric(6, 4),
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "archetype_ratio_rules" ADD CONSTRAINT "archetype_ratio_rules_archetype_id_archetypes_id_fk" FOREIGN KEY ("archetype_id") REFERENCES "public"."archetypes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "archetype_ratio_rules" ADD CONSTRAINT "archetype_ratio_rules_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "archetype_ratio_rules" ADD CONSTRAINT "archetype_ratio_rules_citation_id_citations_id_fk" FOREIGN KEY ("citation_id") REFERENCES "public"."citations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "archetype_roles" ADD CONSTRAINT "archetype_roles_archetype_id_archetypes_id_fk" FOREIGN KEY ("archetype_id") REFERENCES "public"."archetypes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "archetype_roles" ADD CONSTRAINT "archetype_roles_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "archetypes" ADD CONSTRAINT "archetypes_parent_id_archetypes_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."archetypes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bar_inventory_items" ADD CONSTRAINT "bar_inventory_items_inventory_id_bar_inventories_id_fk" FOREIGN KEY ("inventory_id") REFERENCES "public"."bar_inventories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bar_inventory_items" ADD CONSTRAINT "bar_inventory_items_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bartender_feedback" ADD CONSTRAINT "bartender_feedback_generation_record_id_generation_records_id_fk" FOREIGN KEY ("generation_record_id") REFERENCES "public"."generation_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "citations" ADD CONSTRAINT "citations_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "citations" ADD CONSTRAINT "citations_snapshot_id_source_snapshots_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "public"."source_snapshots"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "claims" ADD CONSTRAINT "claims_citation_id_citations_id_fk" FOREIGN KEY ("citation_id") REFERENCES "public"."citations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cocktail_aliases" ADD CONSTRAINT "cocktail_aliases_cocktail_id_cocktails_id_fk" FOREIGN KEY ("cocktail_id") REFERENCES "public"."cocktails"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cocktail_aliases" ADD CONSTRAINT "cocktail_aliases_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cocktail_families" ADD CONSTRAINT "cocktail_families_parent_id_cocktail_families_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."cocktail_families"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cocktail_formulations" ADD CONSTRAINT "cocktail_formulations_cocktail_id_cocktails_id_fk" FOREIGN KEY ("cocktail_id") REFERENCES "public"."cocktails"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cocktail_formulations" ADD CONSTRAINT "cocktail_formulations_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cocktail_formulations" ADD CONSTRAINT "cocktail_formulations_family_id_cocktail_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."cocktail_families"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cocktail_formulations" ADD CONSTRAINT "cocktail_formulations_technique_id_techniques_id_fk" FOREIGN KEY ("technique_id") REFERENCES "public"."techniques"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cocktail_formulations" ADD CONSTRAINT "cocktail_formulations_glassware_id_glassware_id_fk" FOREIGN KEY ("glassware_id") REFERENCES "public"."glassware"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cocktail_formulations" ADD CONSTRAINT "cocktail_formulations_ice_style_id_ice_styles_id_fk" FOREIGN KEY ("ice_style_id") REFERENCES "public"."ice_styles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cocktail_formulations" ADD CONSTRAINT "cocktail_formulations_supersedes_id_cocktail_formulations_id_fk" FOREIGN KEY ("supersedes_id") REFERENCES "public"."cocktail_formulations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cocktail_tags" ADD CONSTRAINT "cocktail_tags_cocktail_id_cocktails_id_fk" FOREIGN KEY ("cocktail_id") REFERENCES "public"."cocktails"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cocktail_tags" ADD CONSTRAINT "cocktail_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collection_items" ADD CONSTRAINT "collection_items_collection_id_collections_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."collections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collection_items" ADD CONSTRAINT "collection_items_cocktail_id_cocktails_id_fk" FOREIGN KEY ("cocktail_id") REFERENCES "public"."cocktails"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collection_items" ADD CONSTRAINT "collection_items_generation_record_id_generation_records_id_fk" FOREIGN KEY ("generation_record_id") REFERENCES "public"."generation_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_cocktail_id_cocktails_id_fk" FOREIGN KEY ("cocktail_id") REFERENCES "public"."cocktails"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_generation_record_id_generation_records_id_fk" FOREIGN KEY ("generation_record_id") REFERENCES "public"."generation_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flavor_families" ADD CONSTRAINT "flavor_families_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flavor_headings" ADD CONSTRAINT "flavor_headings_family_id_flavor_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."flavor_families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flavor_pair_candidates" ADD CONSTRAINT "flavor_pair_candidates_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flavor_pair_candidates" ADD CONSTRAINT "flavor_pair_candidates_heading_a_id_flavor_headings_id_fk" FOREIGN KEY ("heading_a_id") REFERENCES "public"."flavor_headings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flavor_pair_candidates" ADD CONSTRAINT "flavor_pair_candidates_heading_b_id_flavor_headings_id_fk" FOREIGN KEY ("heading_b_id") REFERENCES "public"."flavor_headings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flavor_pair_occurrences" ADD CONSTRAINT "flavor_pair_occurrences_candidate_id_flavor_pair_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."flavor_pair_candidates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flavor_pair_occurrences" ADD CONSTRAINT "flavor_pair_occurrences_snapshot_id_source_snapshots_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "public"."source_snapshots"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flavor_relationship_evidence" ADD CONSTRAINT "flavor_relationship_evidence_relationship_id_flavor_relationships_id_fk" FOREIGN KEY ("relationship_id") REFERENCES "public"."flavor_relationships"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flavor_relationship_evidence" ADD CONSTRAINT "flavor_relationship_evidence_citation_id_citations_id_fk" FOREIGN KEY ("citation_id") REFERENCES "public"."citations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flavor_relationship_evidence" ADD CONSTRAINT "flavor_relationship_evidence_candidate_id_flavor_pair_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."flavor_pair_candidates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flavor_relationships" ADD CONSTRAINT "flavor_relationships_ingredient_a_id_ingredients_id_fk" FOREIGN KEY ("ingredient_a_id") REFERENCES "public"."ingredients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flavor_relationships" ADD CONSTRAINT "flavor_relationships_ingredient_b_id_ingredients_id_fk" FOREIGN KEY ("ingredient_b_id") REFERENCES "public"."ingredients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formulation_components" ADD CONSTRAINT "formulation_components_formulation_id_cocktail_formulations_id_fk" FOREIGN KEY ("formulation_id") REFERENCES "public"."cocktail_formulations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formulation_components" ADD CONSTRAINT "formulation_components_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formulation_components" ADD CONSTRAINT "formulation_components_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formulation_garnishes" ADD CONSTRAINT "formulation_garnishes_formulation_id_cocktail_formulations_id_fk" FOREIGN KEY ("formulation_id") REFERENCES "public"."cocktail_formulations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formulation_garnishes" ADD CONSTRAINT "formulation_garnishes_garnish_id_garnishes_id_fk" FOREIGN KEY ("garnish_id") REFERENCES "public"."garnishes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formulation_garnishes" ADD CONSTRAINT "formulation_garnishes_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formulation_steps" ADD CONSTRAINT "formulation_steps_formulation_id_cocktail_formulations_id_fk" FOREIGN KEY ("formulation_id") REFERENCES "public"."cocktail_formulations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formulation_steps" ADD CONSTRAINT "formulation_steps_technique_id_techniques_id_fk" FOREIGN KEY ("technique_id") REFERENCES "public"."techniques"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "garnishes" ADD CONSTRAINT "garnishes_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_components" ADD CONSTRAINT "generated_components_generation_record_id_generation_records_id_fk" FOREIGN KEY ("generation_record_id") REFERENCES "public"."generation_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_components" ADD CONSTRAINT "generated_components_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_components" ADD CONSTRAINT "generated_components_preparation_id_preparations_id_fk" FOREIGN KEY ("preparation_id") REFERENCES "public"."preparations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_components" ADD CONSTRAINT "generated_components_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generation_records" ADD CONSTRAINT "generation_records_generator_version_id_generator_versions_id_fk" FOREIGN KEY ("generator_version_id") REFERENCES "public"."generator_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generation_records" ADD CONSTRAINT "generation_records_dataset_version_id_dataset_versions_id_fk" FOREIGN KEY ("dataset_version_id") REFERENCES "public"."dataset_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generation_records" ADD CONSTRAINT "generation_records_archetype_id_archetypes_id_fk" FOREIGN KEY ("archetype_id") REFERENCES "public"."archetypes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generation_records" ADD CONSTRAINT "generation_records_saved_formulation_id_cocktail_formulations_id_fk" FOREIGN KEY ("saved_formulation_id") REFERENCES "public"."cocktail_formulations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iba_import_staging" ADD CONSTRAINT "iba_import_staging_run_id_import_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."import_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iba_import_staging" ADD CONSTRAINT "iba_import_staging_persisted_formulation_id_cocktail_formulations_id_fk" FOREIGN KEY ("persisted_formulation_id") REFERENCES "public"."cocktail_formulations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_issues" ADD CONSTRAINT "import_issues_run_id_import_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."import_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_issues" ADD CONSTRAINT "import_issues_item_id_import_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."import_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_items" ADD CONSTRAINT "import_items_run_id_import_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."import_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_items" ADD CONSTRAINT "import_items_snapshot_id_source_snapshots_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "public"."source_snapshots"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_runs" ADD CONSTRAINT "import_runs_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_aliases" ADD CONSTRAINT "ingredient_aliases_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_aliases" ADD CONSTRAINT "ingredient_aliases_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_allergens" ADD CONSTRAINT "ingredient_allergens_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_allergens" ADD CONSTRAINT "ingredient_allergens_allergen_id_allergens_id_fk" FOREIGN KEY ("allergen_id") REFERENCES "public"."allergens"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_categories" ADD CONSTRAINT "ingredient_categories_parent_id_ingredient_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."ingredient_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_flavor_headings" ADD CONSTRAINT "ingredient_flavor_headings_heading_id_flavor_headings_id_fk" FOREIGN KEY ("heading_id") REFERENCES "public"."flavor_headings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_flavor_headings" ADD CONSTRAINT "ingredient_flavor_headings_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_roles" ADD CONSTRAINT "ingredient_roles_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_roles" ADD CONSTRAINT "ingredient_roles_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_roles" ADD CONSTRAINT "ingredient_roles_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_tags" ADD CONSTRAINT "ingredient_tags_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_tags" ADD CONSTRAINT "ingredient_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredients" ADD CONSTRAINT "ingredients_category_id_ingredient_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."ingredient_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredients" ADD CONSTRAINT "ingredients_parent_id_ingredients_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."ingredients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_notes" ADD CONSTRAINT "personal_notes_cocktail_id_cocktails_id_fk" FOREIGN KEY ("cocktail_id") REFERENCES "public"."cocktails"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_notes" ADD CONSTRAINT "personal_notes_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_notes" ADD CONSTRAINT "personal_notes_generation_record_id_generation_records_id_fk" FOREIGN KEY ("generation_record_id") REFERENCES "public"."generation_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preparation_components" ADD CONSTRAINT "preparation_components_preparation_id_preparations_id_fk" FOREIGN KEY ("preparation_id") REFERENCES "public"."preparations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preparation_components" ADD CONSTRAINT "preparation_components_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preparation_components" ADD CONSTRAINT "preparation_components_nested_preparation_id_preparations_id_fk" FOREIGN KEY ("nested_preparation_id") REFERENCES "public"."preparations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preparation_steps" ADD CONSTRAINT "preparation_steps_preparation_id_preparations_id_fk" FOREIGN KEY ("preparation_id") REFERENCES "public"."preparations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preparations" ADD CONSTRAINT "preparations_output_ingredient_id_ingredients_id_fk" FOREIGN KEY ("output_ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preparations" ADD CONSTRAINT "preparations_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_snapshots" ADD CONSTRAINT "source_snapshots_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "substitution_adjustments" ADD CONSTRAINT "substitution_adjustments_substitution_id_substitutions_id_fk" FOREIGN KEY ("substitution_id") REFERENCES "public"."substitutions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "substitutions" ADD CONSTRAINT "substitutions_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "substitutions" ADD CONSTRAINT "substitutions_substitute_ingredient_id_ingredients_id_fk" FOREIGN KEY ("substitute_ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "substitutions" ADD CONSTRAINT "substitutions_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "allergens_slug_unique" ON "allergens" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "archetype_ratio_rules_archetype_idx" ON "archetype_ratio_rules" USING btree ("archetype_id");--> statement-breakpoint
CREATE UNIQUE INDEX "archetypes_slug_version_unique" ON "archetypes" USING btree ("slug","version");--> statement-breakpoint
CREATE UNIQUE INDEX "bar_inventories_owner_name_unique" ON "bar_inventories" USING btree ("owner_key","name");--> statement-breakpoint
CREATE INDEX "bar_inventory_items_ingredient_idx" ON "bar_inventory_items" USING btree ("ingredient_id");--> statement-breakpoint
CREATE INDEX "bartender_feedback_generation_idx" ON "bartender_feedback" USING btree ("generation_record_id","created_at");--> statement-breakpoint
CREATE INDEX "citations_source_idx" ON "citations" USING btree ("source_id");--> statement-breakpoint
CREATE INDEX "claims_subject_idx" ON "claims" USING btree ("subject_type","subject_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cocktail_aliases_normalized_unique" ON "cocktail_aliases" USING btree ("normalized_alias");--> statement-breakpoint
CREATE UNIQUE INDEX "cocktail_families_slug_unique" ON "cocktail_families" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "cocktail_formulations_source_locator_fingerprint_unique" ON "cocktail_formulations" USING btree ("source_id","source_locator","fingerprint");--> statement-breakpoint
CREATE INDEX "cocktail_formulations_cocktail_idx" ON "cocktail_formulations" USING btree ("cocktail_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cocktails_slug_unique" ON "cocktails" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "cocktails_normalized_name_unique" ON "cocktails" USING btree ("normalized_name");--> statement-breakpoint
CREATE INDEX "cocktails_name_trgm_idx" ON "cocktails" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "collection_items_ordinal_unique" ON "collection_items" USING btree ("collection_id","ordinal");--> statement-breakpoint
CREATE UNIQUE INDEX "collections_owner_slug_unique" ON "collections" USING btree ("owner_key","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "dataset_versions_version_unique" ON "dataset_versions" USING btree ("version");--> statement-breakpoint
CREATE UNIQUE INDEX "favorites_owner_cocktail_unique" ON "favorites" USING btree ("owner_key","cocktail_id");--> statement-breakpoint
CREATE UNIQUE INDEX "favorites_owner_generation_unique" ON "favorites" USING btree ("owner_key","generation_record_id");--> statement-breakpoint
CREATE UNIQUE INDEX "flavor_families_source_slug_unique" ON "flavor_families" USING btree ("source_id","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "flavor_families_source_ordinal_unique" ON "flavor_families" USING btree ("source_id","ordinal");--> statement-breakpoint
CREATE UNIQUE INDEX "flavor_headings_family_slug_unique" ON "flavor_headings" USING btree ("family_id","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "flavor_headings_normalized_unique" ON "flavor_headings" USING btree ("normalized_name");--> statement-breakpoint
CREATE UNIQUE INDEX "flavor_pair_candidates_source_pair_unique" ON "flavor_pair_candidates" USING btree ("source_id","heading_a_id","heading_b_id");--> statement-breakpoint
CREATE UNIQUE INDEX "flavor_pair_occurrences_locator_unique" ON "flavor_pair_occurrences" USING btree ("candidate_id","locator_fingerprint");--> statement-breakpoint
CREATE UNIQUE INDEX "flavor_relationship_evidence_unique" ON "flavor_relationship_evidence" USING btree ("relationship_id","citation_id");--> statement-breakpoint
CREATE UNIQUE INDEX "flavor_relationships_pair_type_unique" ON "flavor_relationships" USING btree ("ingredient_a_id","ingredient_b_id","type");--> statement-breakpoint
CREATE UNIQUE INDEX "formulation_components_ordinal_unique" ON "formulation_components" USING btree ("formulation_id","ordinal");--> statement-breakpoint
CREATE UNIQUE INDEX "formulation_garnishes_ordinal_unique" ON "formulation_garnishes" USING btree ("formulation_id","ordinal");--> statement-breakpoint
CREATE UNIQUE INDEX "formulation_steps_ordinal_unique" ON "formulation_steps" USING btree ("formulation_id","ordinal");--> statement-breakpoint
CREATE UNIQUE INDEX "garnishes_slug_unique" ON "garnishes" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "generated_components_ordinal_unique" ON "generated_components" USING btree ("generation_record_id","ordinal");--> statement-breakpoint
CREATE UNIQUE INDEX "generation_records_public_id_unique" ON "generation_records" USING btree ("public_id");--> statement-breakpoint
CREATE UNIQUE INDEX "generation_records_replay_unique" ON "generation_records" USING btree ("generator_version_id","dataset_version_id","seed","request_fingerprint");--> statement-breakpoint
CREATE INDEX "generation_records_owner_created_idx" ON "generation_records" USING btree ("owner_key","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "generator_versions_version_unique" ON "generator_versions" USING btree ("version");--> statement-breakpoint
CREATE UNIQUE INDEX "glassware_slug_unique" ON "glassware" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "iba_import_staging_run_url_unique" ON "iba_import_staging" USING btree ("run_id","canonical_url");--> statement-breakpoint
CREATE INDEX "iba_import_staging_formulation_fingerprint_idx" ON "iba_import_staging" USING btree ("formulation_fingerprint");--> statement-breakpoint
CREATE UNIQUE INDEX "ice_styles_slug_unique" ON "ice_styles" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "import_issues_run_status_idx" ON "import_issues" USING btree ("run_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "import_items_run_external_unique" ON "import_items" USING btree ("run_id","external_key");--> statement-breakpoint
CREATE INDEX "import_items_fingerprint_idx" ON "import_items" USING btree ("normalized_fingerprint");--> statement-breakpoint
CREATE INDEX "import_runs_kind_started_idx" ON "import_runs" USING btree ("kind","started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "ingredient_aliases_normalized_unique" ON "ingredient_aliases" USING btree ("normalized_alias");--> statement-breakpoint
CREATE UNIQUE INDEX "ingredient_categories_slug_unique" ON "ingredient_categories" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "ingredients_slug_unique" ON "ingredients" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "ingredients_normalized_name_unique" ON "ingredients" USING btree ("normalized_name");--> statement-breakpoint
CREATE INDEX "ingredients_name_trgm_idx" ON "ingredients" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "personal_notes_owner_created_idx" ON "personal_notes" USING btree ("owner_key","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "preparation_components_ordinal_unique" ON "preparation_components" USING btree ("preparation_id","ordinal");--> statement-breakpoint
CREATE UNIQUE INDEX "preparation_steps_ordinal_unique" ON "preparation_steps" USING btree ("preparation_id","ordinal");--> statement-breakpoint
CREATE UNIQUE INDEX "preparations_slug_unique" ON "preparations" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "review_decisions_subject_idx" ON "review_decisions" USING btree ("subject_type","subject_id");--> statement-breakpoint
CREATE UNIQUE INDEX "roles_slug_unique" ON "roles" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "source_snapshots_locator_hash_unique" ON "source_snapshots" USING btree ("locator","content_sha256");--> statement-breakpoint
CREATE INDEX "source_snapshots_source_idx" ON "source_snapshots" USING btree ("source_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sources_canonical_url_unique" ON "sources" USING btree ("canonical_url");--> statement-breakpoint
CREATE UNIQUE INDEX "substitution_adjustments_metric_unique" ON "substitution_adjustments" USING btree ("substitution_id","metric");--> statement-breakpoint
CREATE UNIQUE INDEX "substitutions_endpoints_context_unique" ON "substitutions" USING btree ("ingredient_id","substitute_ingredient_id","context");--> statement-breakpoint
CREATE INDEX "substitutions_substitute_idx" ON "substitutions" USING btree ("substitute_ingredient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "tags_slug_unique" ON "tags" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "techniques_slug_unique" ON "techniques" USING btree ("slug");
