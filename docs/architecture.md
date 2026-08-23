# Architecture

## Boundaries

Mr Koktel is a single deployable application with deliberately separate internal layers:

1. `src/app` and `src/components` render the public and protected web interfaces. They may orchestrate a use case but do not define cocktail rules.
2. `src/domain` is framework-independent TypeScript. It owns archetypes, roles, balance, dilution, compatibility, validation, scoring, seeded selection, measurements, and procedural text. It does not import React, Next.js, Drizzle, environment variables, or networking.
3. `src/db` owns the relational schema, connection factory, migrations, and persistence helpers. PostgreSQL constraints protect identities, ranges, ordered relationships, aliases, and provenance links.
4. `src/importers` turns untrusted external source material into raw snapshots, parsed records, normalized staging records, review issues, and finally persisted records. Source parsing and database persistence are separate operations.
5. `src/data` validates checked-in starter data at the repository boundary. It never silently fills unknown measurements.
6. `src/security` contains the single-bartender session boundary, origin checks, and rate limits.

The generator accepts a typed `DomainCatalog`; it does not query a database while searching. The current API passes the compiled reference catalog in `src/domain/catalog/reference.ts`. Public cocktail, ingredient, and admin reads use PostgreSQL when `DATABASE_URL` is configured and otherwise use the small embedded display catalog. A future adapter may load an approved immutable generator snapshot from PostgreSQL, but that adapter is not part of this release. Keeping the active generator catalog explicit makes a generation reproducible and keeps data-access failures out of the search algorithm.

## Web request paths

- Read pages use server components and pass serializable view data to small client explorers.
- `POST /api/generate` validates a bounded JSON request, applies origin and rate checks, invokes the pure engine, and returns either a versioned result or a meaningful failure.
- Admin login creates a signed, `HttpOnly`, `SameSite=Strict` session cookie. The first release is intentionally a single-bartender deployment.
- `/api/health/live` proves that the HTTP process can answer. `/api/health/ready` executes `SELECT 1` when `DATABASE_URL` is configured, fails when `REQUIRE_DATABASE=true` and the URL is absent, and otherwise reports embedded-catalog mode ready. It does not validate every application setting.

## Data flow and provenance

The import lifecycle is:

```text
discover -> fetch/extract -> content-addressed snapshot -> parse -> normalize
         -> resolve aliases -> validate -> issue/review queue -> persist
```

`cocktails` represent identities; `cocktail_formulations` represent recipes. An IBA formulation, historical reconstruction, house recipe, and generated formulation can coexist. A source snapshot is immutable. A citation points to a locator in a source/snapshot. Claims carry certainty, so disputed history is not flattened into an authoritative paragraph.

Flavor evidence is similarly layered. A pair observed in the supplied book is a candidate occurrence, not an approved generator weight. Reviewed relationships can have multiple evidence rows and an explicit type, context, confidence, subjectivity, and status.

There are three deliberately separate data planes: checked-in `data/seed` records are validated and seeded into PostgreSQL for DB-backed public/admin reads; `src/domain/catalog/reference.ts` is the compiled runtime generator catalog; explicit IBA/PDF imports add source and staging records to PostgreSQL. Changing or promoting a database record does not silently mutate generator behavior.

## Generator execution

```text
normalized constraints + catalog version + generator version + seed
  -> viable archetypes
  -> role candidate pools
  -> bounded candidate construction
  -> quantity optimization
  -> raw balance and dilution
  -> hard structural/physical/technique validation
  -> independent score dimensions
  -> confidence gate
  -> best surviving candidate retained per represented archetype
  -> score-weighted seeded archetype choice
  -> score-weighted seeded choice within 3.5 points of that archetype's best
  -> procedural name, description, and explanation from the trace
```

The seed chooses only among candidates that survive hard gates. It is not a substitute for validation.

## Deployment

The production Docker image is a Next.js standalone server running as an unprivileged user. Compose adds PostgreSQL, a persistent volume, a one-shot migrate/seed service, dependency health gates, restart policies, and application health checks. There is no managed-platform requirement. The supplied Compose mapping publishes `${APP_PORT:-3000}:3000` on all host interfaces; a production operator should restrict it with a host firewall, an explicit loopback bind, or a private proxy network. A conventional Caddy or nginx reverse proxy should terminate TLS, enforce request limits, and forward to the app.

## Scaling characteristics

The generator bounds slot pools, beam width, and evaluated candidates. Stable sorting prevents database row order from changing a seed result. PostgreSQL name and relationship indexes support a much larger knowledge library without loading raw import payloads into public list queries. Page-level reads should select view-specific columns and avoid source snapshots unless provenance is opened.

One Node process and the in-memory rate limiter suit the intended single VPS. Multiple replicas require shared session/rate state and a deployment-wide cache/version invalidation mechanism.
