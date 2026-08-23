import { ZodError } from "zod";

import { DEFAULT_SEED_DIRECTORY, loadSeedKnowledge } from "../src/data";

const main = async (): Promise<void> => {
  const seed = await loadSeedKnowledge();
  const quantitativeRanges = seed.ingredients.ingredients.reduce(
    (count, ingredient) =>
      count + Object.values(ingredient.composition).filter((range) => range !== null).length,
    0,
  );

  const summary = {
    datasetVersion: seed.manifest.datasetVersion,
    directory: DEFAULT_SEED_DIRECTORY,
    sources: seed.sources.sources.length,
    ingredients: seed.ingredients.ingredients.length,
    quantifiedRanges: quantitativeRanges,
    relationships: seed.relationships.relationships.length,
    substitutions: seed.substitutions.substitutions.length,
    formulations: seed.cocktails.formulations.length,
    preparations: seed.preparations.preparations.length,
    techniques: seed.service.techniques.length,
    glassware: seed.service.glassware.length,
    ice: seed.service.ice.length,
    unknownPolicy: seed.manifest.unknownValuePolicy,
  };

  process.stdout.write(`Seed data valid\n${JSON.stringify(summary, null, 2)}\n`);
};

main().catch((error: unknown) => {
  if (error instanceof ZodError) {
    process.stderr.write(`Seed data validation failed\n${error.toString()}\n`);
  } else {
    const detail = error instanceof Error ? error.stack ?? error.message : String(error);
    process.stderr.write(`Seed data validation failed\n${detail}\n`);
  }
  process.exitCode = 1;
});
