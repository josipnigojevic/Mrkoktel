# Operations

## Production prerequisites

A Linux VPS needs Docker Engine with the Compose plugin. Put the app behind a TLS-terminating Caddy or nginx reverse proxy. Do not publish PostgreSQL’s port. The supplied `${APP_BIND_ADDRESS:-127.0.0.1}:${APP_PORT:-3000}:3000` mapping binds to loopback by default for a same-host reverse proxy. Set `APP_BIND_ADDRESS` to another explicit interface only when the proxy is remote or the app is attached to a deliberately protected network.

## First deployment

```sh
git clone YOUR_REPOSITORY_URL mr-koktel
cd mr-koktel
cp .env.example .env
```

Set a unique database password, its explicit application connection URL, an admin password, a cryptographically random encoded session secret of at least 32 characters, and the public HTTPS `APP_ORIGIN`. Keep `.env` readable only by the deployment account. Then:

```sh
docker compose build --pull
docker compose up -d
docker compose ps
curl --fail http://127.0.0.1:3000/api/health/live
curl --fail http://127.0.0.1:3000/api/health/ready
```

Compose starts a PostgreSQL 18 container, waits for its health check, runs the checked-in migrations, seeds the base vocabulary, and ensures the observed IBA cocktail corpus is persisted in a one-shot tools container before the web server starts. A fresh production deployment must not stop at the 20-row starter formulation seed: `pnpm db:ensure-iba` skips only when at least the expected 102 IBA cocktail records are already present. PostgreSQL 18 stores `PGDATA` under `/var/lib/postgresql/18/docker`; the named volume deliberately mounts `/var/lib/postgresql` as required by the official image.

### Database URL and reserved characters

Compose passes `DATABASE_URL` from `.env` directly to the migration and application containers; it does not construct a URL from the other PostgreSQL variables. `POSTGRES_PASSWORD` must contain the raw password used to initialize PostgreSQL. `DATABASE_URL` must use the Docker service host `db` and must percent-encode URI-reserved characters in its password component. For example:

```dotenv
POSTGRES_PASSWORD='p@ss/word'
DATABASE_URL=postgresql://mrkoktel:p%40ss%2Fword@db:5432/mrkoktel
```

The decoded URL password must exactly equal `POSTGRES_PASSWORD`. Single-quote the raw value when it contains characters such as `$` that Compose might otherwise interpolate. A mismatch on first initialization prevents application authentication. On an existing volume, changing `POSTGRES_PASSWORD` does not rotate the stored PostgreSQL role password; use the coordinated rotation procedure below.

## Health semantics

- `/api/health/live` returns success when the web process can serve requests. It does not touch PostgreSQL and is suitable for process restart decisions.
- `/api/health/ready` executes `SELECT 1` when `DATABASE_URL` is set. It returns `503` when the query fails, or when `REQUIRE_DATABASE=true` and the URL is absent. Without a URL and without that requirement, it reports embedded-catalog mode ready. It sends `Cache-Control: no-store`, is the Compose service health target, and does not validate every application setting.

Do not restart a healthy process merely because a transient database outage makes readiness fail; restore the dependency and allow readiness to recover.

## Migrations and upgrades

Create SQL migration files during development with:

```sh
pnpm db:generate
```

Review the SQL and schema snapshot before committing. Production applies checked-in migration history and then verifies the IBA corpus:

```sh
docker compose run --rm migrate sh -c "pnpm db:migrate && pnpm db:seed && pnpm db:ensure-iba"
```

For an application upgrade:

1. Take and verify a database backup.
2. Pull the target commit/tag.
3. Review release notes, migration SQL, and environment changes.
4. Build the new images.
5. Run the migration/bootstrap job.
6. Replace the app container and confirm readiness and key workflows.

Never roll application code back across an incompatible schema migration without a tested database restore/forward-fix plan.

## Backup

Create a custom-format logical backup outside the container:

```sh
mkdir -p backups
docker compose exec -T db pg_dump \
  --username "$POSTGRES_USER" \
  --dbname "$POSTGRES_DB" \
  --format=custom \
  --no-owner \
  --no-acl > "backups/mr-koktel-$(date +%Y%m%d-%H%M%S).dump"
```

The shell variables above must match the deployed `.env`; export them in the operator shell first or replace them with the concrete non-secret database/user names. Backups contain user/admin content and source payloads: encrypt them, keep them off-host, rotate them, and test restores regularly.

## Restore drill

Restore into a new empty database rather than overwriting the live database:

```sh
docker compose exec -T db createdb --username "$POSTGRES_USER" mrkoktel_restore
docker compose exec -T db pg_restore \
  --username "$POSTGRES_USER" \
  --dbname mrkoktel_restore \
  --clean \
  --if-exists \
  --no-owner \
  --no-acl < backups/SELECTED_BACKUP.dump
```

Run migrations and read-only integrity checks against the restored database, then delete the drill database when the check is complete. A volume snapshot is useful in addition to, not instead of, tested logical backups.

## Reverse proxy

Forward the original host, scheme, client address, and request ID. Set conservative body/header/time limits. Example Caddy shape:

```text
cocktails.example.com {
  encode zstd gzip
  reverse_proxy 127.0.0.1:3000
}
```

Set `APP_ORIGIN=https://cocktails.example.com`. The application’s origin check intentionally rejects state-changing browser requests from other origins.

## Source imports in containers

The production bootstrap already runs `pnpm db:ensure-iba`; it performs a live IBA import only when the expected corpus is missing, and otherwise exits without adding duplicate import runs or issues. IBA imports need outbound network access from the tools container. To manually inspect or refresh the corpus, mount one host cache into both one-shot containers so the content-addressed source HTML from both runs survives container exit and remains available for provenance review:

```sh
mkdir -p data/imports/cache/iba
docker compose run --rm \
  --volume "$PWD/data/imports/cache:/imports/cache" \
  migrate pnpm import:iba -- --dry-run --cache-dir /imports/cache/iba
docker compose run --rm \
  --volume "$PWD/data/imports/cache:/imports/cache" \
  migrate pnpm db:ensure-iba
```

`pnpm import:iba -- --persist` always creates a new import run; use `pnpm db:ensure-iba` for deployment/bootstrap because it checks for the existing corpus first. The importer performs a fresh live crawl when it needs to import; `--cache-dir` archives fetched bytes by content hash but is not an offline replay switch. Review the dry-run promptly and compare the retained hashes if exact source identity matters before persistence. The cache contains third-party source HTML used for provenance and review, so keep it out of public artifacts and source control unless its redistribution rights have been established.

For a local PDF, bind-mount only that file read-only and write a candidate report to a separate mounted directory. The tools image contains Poppler's `pdftotext`; the normal app container does not need or receive the book.

```sh
mkdir -p data/imports/reports
docker compose run --rm \
  --volume "/absolute/path/to/book.pdf:/imports/source.pdf:ro" \
  migrate pnpm import:flavor -- /imports/source.pdf \
  --candidate-output /app/data/imports/reports/flavor-candidates.json
```

## Logs and incident clues

```sh
docker compose logs --tail=200 app
docker compose logs --tail=200 migrate
docker compose logs --tail=200 db
```

Safe public errors do not expose stacks. Use server logs and import-run issue records for diagnosis. Rotate Docker logs at the daemon level or configure a bounded logging driver on long-lived VPS hosts.

## Secret rotation

- Changing `SESSION_SECRET` invalidates all admin sessions after the app container is recreated with the new environment.
- Change `ADMIN_PASSWORD` and recreate the app container to rotate the verifier input; a plain restart does not reload values injected when the container was created.
- Database password rotation requires coordinated PostgreSQL role and `.env` changes; verify readiness before ending the maintenance window.
- Source importer user-agent contact details should identify the deployed operator without containing secrets.
