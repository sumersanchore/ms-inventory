# Single-Image Release & Migration Procedure

One OCI image built from `Dockerfile` serves both migration execution (`APP_MODE=migrate`) and the Next.js standalone runtime (`APP_MODE=web`) on port `3000`.

## Pre-Release Migration

Run the release image once in migration mode using dedicated `MIGRATION_DATABASE_URL` credentials (never `DATABASE_URL`):

```sh
docker run --rm \
  -e APP_MODE=migrate \
  -e MS_RELEASE_DB="$MS_RELEASE_DB" -e PG_SSL_MODE=verify-full \
  -e MIGRATION_DATABASE_URL="$MIGRATION_DATABASE_URL" \
  ms-inventory:release
```

## Runtime Startup

Start the exact same image digest in `web` mode with least-privilege `DATABASE_URL` (`inv_app`, non-owner, `NOBYPASSRLS`):

```sh
docker run -d -p 3000:3000 \
  -e APP_MODE=web \
  -e DATABASE_URL="$DATABASE_URL" \
  -e SESSION_SECRET="$SESSION_SECRET" \
  -e APP_ORIGIN="https://inventory.example.com" \
  -e JOB_POLLER_ENABLED=true \
  ms-inventory:release
```

## Health Probes

- Liveness: `GET /api/v1/health` (excludes DB; returns HTTP 200 `{ ok: true, data: { status: "ok", ... } }`)
- Readiness: `GET /api/v1/ready` (verifies PostgreSQL pool + `inv_meta.schema_migrations` checksum readiness; returns 200 when ready, 503 when not ready)

