import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

import {
  CocktailsDocumentSchema,
  IngredientsDocumentSchema,
  ManifestDocumentSchema,
  PreparationsDocumentSchema,
  RelationshipsDocumentSchema,
  SeedKnowledgeSchema,
  ServiceDocumentSchema,
  SourcesDocumentSchema,
  SubstitutionsDocumentSchema,
  type SeedKnowledge,
} from "./schema";

export const DEFAULT_SEED_DIRECTORY = fileURLToPath(new URL("../../data/seed/", import.meta.url));

const readJson = async (directory: string, filename: string): Promise<unknown> => {
  const absolutePath = path.join(directory, filename);
  const source = await readFile(absolutePath, "utf8");
  try {
    return JSON.parse(source) as unknown;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid JSON in ${absolutePath}: ${detail}`, { cause: error });
  }
};

export const parseSeedKnowledge = (documents: {
  readonly manifest: unknown;
  readonly sources: unknown;
  readonly ingredients: unknown;
  readonly relationships: unknown;
  readonly substitutions: unknown;
  readonly cocktails: unknown;
  readonly preparations: unknown;
  readonly service: unknown;
}): SeedKnowledge =>
  SeedKnowledgeSchema.parse({
    manifest: ManifestDocumentSchema.parse(documents.manifest),
    sources: SourcesDocumentSchema.parse(documents.sources),
    ingredients: IngredientsDocumentSchema.parse(documents.ingredients),
    relationships: RelationshipsDocumentSchema.parse(documents.relationships),
    substitutions: SubstitutionsDocumentSchema.parse(documents.substitutions),
    cocktails: CocktailsDocumentSchema.parse(documents.cocktails),
    preparations: PreparationsDocumentSchema.parse(documents.preparations),
    service: ServiceDocumentSchema.parse(documents.service),
  });

export const loadSeedKnowledge = async (
  directory: string = DEFAULT_SEED_DIRECTORY,
): Promise<SeedKnowledge> => {
  const [manifest, sources, ingredients, relationships, substitutions, cocktails, preparations, service] =
    await Promise.all([
      readJson(directory, "manifest.json"),
      readJson(directory, "sources.json"),
      readJson(directory, "ingredients.json"),
      readJson(directory, "relationships.json"),
      readJson(directory, "substitutions.json"),
      readJson(directory, "cocktails.json"),
      readJson(directory, "preparations.json"),
      readJson(directory, "service.json"),
    ]);

  return parseSeedKnowledge({
    manifest,
    sources,
    ingredients,
    relationships,
    substitutions,
    cocktails,
    preparations,
    service,
  });
};
