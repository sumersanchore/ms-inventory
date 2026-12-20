# Vercel Deployment Settings

<<<<<<< HEAD
This repository supports both the default OCI standalone image (`Dockerfile` + `ops/release.md`) and Vercel serverless deployment.
=======
This repository stays compatible with both the default OCI standalone image (`Dockerfile` + `ops/release.md`) and Vercel serverless deployment.
>>>>>>> 2240cc953cc8482bf9652b413fa0a2c7eacb7778

- When `VERCEL=1` is set (automatic on Vercel), `next.config.ts` disables `output: "standalone"`, `scripts/build-sw.mjs` skips copying into `.next/standalone`, and `src/instrumentation.ts` keeps the in-process background job poller disabled.
- `next.config.ts` includes `src/database/migrations/*.sql` in `/api/v1/ready` tracing so migration checksum readiness works in serverless functions.
- Security and cache headers (`/sw.js`, `/staff/:path*`, `/api/:path*`) remain managed in `next.config.ts`.

## Project Settings

| Setting | Value |
| --- | --- |
| Framework Preset | Next.js (`vercel.json`) |
| Root Directory | `.` (repository root) |
<<<<<<< HEAD
| Install Command | `npm ci --include=dev` (required so build-time `esbuild`, `tailwindcss`, and `typescript` are installed even if `NODE_ENV=production` is set) |
=======
| Install Command | `npm ci` |
>>>>>>> 2240cc953cc8482bf9652b413fa0a2c7eacb7778
| Build Command | `npm run build` |
| Node.js Version | `22.x` or `24.x` (matches `package.json` `engines`) |
| Function Region | Match your managed PostgreSQL region (for example `bom1` Mumbai for India) |

<<<<<<< HEAD
> [!WARNING]
> **Do not set `NODE_ENV=production` manually in Vercel Environment Variables.** Vercel manages `NODE_ENV` automatically. Setting it manually causes plain `npm ci` to skip `devDependencies` (triggering `Cannot find package 'esbuild'`). `vercel.json` sets `npm ci --include=dev` to guard against this.

=======
>>>>>>> 2240cc953cc8482bf9652b413fa0a2c7eacb7778
> [!IMPORTANT]
> **PostgreSQL 17+ is required.** Do not run migrations during Vercel builds or from serverless request handlers. `runMigrations` uses a session-level `pg_advisory_lock`, so apply migrations once before deploying using a **direct (unpooled)** connection with the dedicated `inv_migrator` role:
>
> ```sh
> PG_SSL_MODE=verify-full \
> MS_RELEASE_DB="<database-name>" \
> MIGRATION_DATABASE_URL="postgresql://inv_migrator:...@host:5432/<database-name>" \
> npm run db:migrate
> ```

## Environment Variables (Vercel Dashboard)

Set these in **Project Settings -> Environment Variables** for Production (and Preview if using an isolated staging database):

| Variable | Value / Guidance |
| --- | --- |
| `DATABASE_URL` | Least-privilege runtime role (`inv_app`, non-owner, `NOBYPASSRLS`). Transaction-pooled PgBouncer URLs are compatible because tenant context uses transaction-local `set_config('app.company_id', $1, true)`. |
| `SESSION_SECRET` | CSPRNG secret, minimum 32 characters. |
| `APP_ORIGIN` | Full HTTPS production URL (for example `https://inventory.example.com`). Controls `Secure` session cookie enforcement and origin checks. |
| `NEXT_PUBLIC_APP_ORIGIN` | Same HTTPS origin as `APP_ORIGIN`. |
| `PG_SSL_MODE` | `verify-full` (recommended for managed cloud PostgreSQL). |
| `PGPOOL_MAX` | `2` (keep small per serverless function instance to avoid exhausting DB connections). |
| `PG_IDLE_TIMEOUT_MS` | `30000` |
| `PG_CONNECTION_TIMEOUT_MS` | `5000` |
| `PG_STATEMENT_TIMEOUT_MS` | `15000` |
| `PG_LOCK_TIMEOUT_MS` | `5000` |
| `JOB_POLLER_ENABLED` | `false` (ephemeral serverless functions cannot run a singleton background poller; host any background worker separately). |
| `IDENTITY_LOCAL_PREVIEW` | `false` |
| `LOG_LEVEL` | `info` |
| `APP_VERSION` | Release version (for example `0.1.0`). |

<<<<<<< HEAD
Do **not** set `MIGRATION_DATABASE_URL`, `TEST_DATABASE_URL`, `BACKUP_DATABASE_URL`, or `NODE_ENV` in the Vercel web runtime environment.
=======
Do **not** set `MIGRATION_DATABASE_URL`, `TEST_DATABASE_URL`, or `BACKUP_DATABASE_URL` in the Vercel web runtime environment.
>>>>>>> 2240cc953cc8482bf9652b413fa0a2c7eacb7778

## Post-Deploy Checks

- Liveness: `GET /api/v1/health` (HTTP `200`, excludes database)
- Readiness: `GET /api/v1/ready` (HTTP `200` when PostgreSQL is reachable and migration checksums match; HTTP `503` otherwise)
- Service worker: `GET /sw.js` returns `Cache-Control: no-cache, no-store, must-revalidate`
<<<<<<< HEAD
=======
- Route timeout overrides: export `export const maxDuration = 60;` in specific Next.js App Router `route.ts` files if an import or report route needs a custom limit.

## Notes on Previews & Fallback Route

- Same-origin requests on Preview deployment URLs pass `checkSameOrigin` (`originUrl.origin === reqUrl.origin`).
- Always point Preview deployments at an isolated staging database, never production data.
- `src/app/(admin)/app/[screen]/page.tsx` only reads `dev-docs/shared/SCREEN-MAP.csv` as an optional fallback and returns an empty list if excluded (all primary screens have dedicated route files).
>>>>>>> 2240cc953cc8482bf9652b413fa0a2c7eacb7778
