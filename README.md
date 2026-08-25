# Mr Koktel

Mr Koktel is a self-hosted cocktail knowledge platform and a deterministic procedural cocktail design engine. It separates canonical formulations, ingredient facts, flavor evidence, structural rules, balance calculations, and generated recipes. Runtime generation uses no AI, model, embedding, prompt, or external service.

The repository currently contains:

- a premium responsive public library, ingredient reference, bar inventory, design bench, methodology pages, and protected admin overview;
- a framework-independent, seeded TypeScript generator with hard validation gates and an inspectable score/decision trace;
- PostgreSQL schema and checked-in Drizzle migrations;
- rerunnable IBA HTML and supplied Flavor Thesaurus PDF import pipelines with raw/staged/reviewed separation;
- structured, provenance-aware starter data and validation;
- unit, generator, importer, schema, stress, and browser workflow tests;
- production and development Docker Compose profiles.

## Quick start with Docker

The host needs Docker with Compose; it does not need Node, pnpm, or PostgreSQL.

```sh
cp .env.example .env
```

Replace `POSTGRES_PASSWORD`, `DATABASE_URL`, `ADMIN_PASSWORD`, and `SESSION_SECRET` in `.env`. `POSTGRES_PASSWORD` is the raw password used by PostgreSQL; `DATABASE_URL` is the explicit connection string used verbatim by the migration and app containers. If the password contains URI-reserved characters, percent-encode its password component in `DATABASE_URL` (for example, raw `p@ss/word` becomes `p%40ss%2Fword`) while leaving `POSTGRES_PASSWORD` raw. The two values must represent the same credential. The session secret must contain at least 32 unpredictable characters. The example `APP_ORIGIN=http://localhost:3000` is correct only for local use; set it to the exact public HTTPS origin before deploying elsewhere. Then run:

```sh
docker compose build
docker compose up -d
docker compose ps
curl --fail http://localhost:3000/api/health/ready
```

The one-shot `migrate` service applies checked-in migrations and the idempotent starter seed before the application becomes ready. Open `http://localhost:3000` after the readiness check passes.

To stop the services without removing the database volume:

```sh
docker compose down
```

## Development

The supported development route also runs entirely in Docker, so the host does not need Node, pnpm, or a published PostgreSQL port. Prepare `.env` as above, then start the database, migration/seed job, and hot-reload application with:

```sh
docker compose -f compose.yaml -f compose.dev.yaml up --build
```

Stop that development stack without removing its database volume with:

```sh
docker compose -f compose.yaml -f compose.dev.yaml down
```

## Verification

Maintainers running quality gates directly need Node 24 and pnpm 11; application startup and Docker-based development above still require only Docker:

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm data:validate
pnpm test:stress -- --count 5000
pnpm build
pnpm test:ui
```

The stress command reports rejection reasons, archetype and ingredient coverage, pairing/base coverage, duplicate recipes and names, invariant failures, score extrema, and bucketed balance distributions. A nonzero invariant count or generation failure makes it exit unsuccessfully.

## IBA production data

Normal application requests never scrape a website or read the supplied book. Production bootstrap does, however, ensure the IBA corpus exists before the app starts: `docker compose up` runs the `migrate` job, which executes `pnpm db:migrate && pnpm db:seed && pnpm db:ensure-iba`. The starter seed alone contains only 20 reviewed formulations; production should not stop there.

`pnpm db:ensure-iba` checks the database first. If the expected 102 IBA cocktail records are already present, it exits without adding duplicate import runs. If they are missing, it performs the bounded, rate-limited IBA import and persists snapshots, staging records, review issues, and source-linked formulations.

## Manual source imports

Manual import commands are still available for inspection and refresh work.

Inspect the current IBA corpus without writing to PostgreSQL:

```sh
pnpm import:iba -- --dry-run --cache-dir data/imports/cache
```

After reviewing the summary, persist snapshots, staging records, review issues, and source-linked formulations. Records with unresolved ingredients or unsupported quantities remain explicitly marked for review rather than being presented as fully resolved:

```sh
pnpm db:ensure-iba
```

Extract review candidates from a locally supplied PDF without storing book prose:

```sh
pnpm import:flavor -- "/absolute/path/to/The Flavor Thesaurus.pdf" --dry-run --candidate-output data/imports/reports/flavor-candidates.json
pnpm import:flavor -- "/absolute/path/to/The Flavor Thesaurus.pdf" --persist
```

Run either command with `--help` to see its bounded options. Import reports preserve unresolved ingredients, unsupported quantities/units, malformed records, duplicates, unexpected categories, and parser failures. Flavor pairs remain review candidates until a human promotes them through the separate manual/database review workflow; this release does not provide a browser promotion queue.

## Documentation

- [Implementation and research brief](docs/implementation-brief.md)
- [Architecture](docs/architecture.md)
- [Cocktail engine and heuristics](docs/cocktail-engine.md)
- [Data, provenance, and import policy](docs/data-and-sources.md)
- [Operations, deployment, backup, and restore](docs/operations.md)
- [Adding ingredients and rule families](docs/extending-the-domain.md)
- [Requirement-by-requirement audit](docs/requirements-audit.md)

## Important limitations

The engine cannot taste. Its balance bands, compatibility weights, dilution estimates, and sensory scores are versioned bartender heuristics—not scientific guarantees. Ingredient chemistry varies by brand, batch, preparation, and temperature. Unknown facts remain unknown and lower confidence. Generated drinks should be test-served and judged by a bartender before service.

The supplied Flavor Thesaurus is used only to derive normalized, reviewable pairing candidates with source locators. Copyrighted prose, recipes, and imagery are not republished.
