# MS Inventory

Run the Next.js application, owner area, same-origin REST API, staff entry point, and offline shell from the repository root. Runtime access uses PostgreSQL 17+ through the restricted `inv_app` login. Docker is optional for local development.

## Local setup

Use Node 24.24.0 and npm 12.2.1. Provision a dedicated development database with PostgreSQL 17 or newer. In `psql`, as a local database administrator:

```sql
CREATE ROLE inv_migrator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE ROLE inv_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
\password inv_migrator
\password inv_app
CREATE DATABASE ms_inventory_dev OWNER inv_migrator;
```

Copy [.env.example](.env.example) to `.env.local` and enter the URLs for the two roles. Set `MS_ISOLATED_DB=ms_inventory_dev` after confirming this is the intended development database. Set a random `SESSION_SECRET` and make `APP_ORIGIN` match the URL you open in the browser. URL-encode passwords in connection strings.

```powershell
npm i
npm run db:setup
npm run dev
```

`db:setup` initializes the migration registry and applies pending migrations to the confirmed database. It leaves the database and its contents in place on repeat runs. Local enrollment and recovery codes appear as development previews.

| Area | Local URL |
|---|---|
| Sign in | http://localhost:3000/login |
| Owner workspace | http://localhost:3000/app |
| Staff entry | http://localhost:3000/staff |
| Liveness | http://localhost:3000/api/v1/health |
| Readiness | http://localhost:3000/api/v1/ready |
| Offline shell | http://localhost:3000/offline |

## Hosted owner registration

In the Vercel project's Production environment variables, set `APP_ORIGIN` to the deployed HTTPS origin, `IDENTITY_RESEND_API_KEY` to a Resend sending key, and `IDENTITY_EMAIL_FROM` to a sender address from a verified Resend domain. Keep the API key in Vercel's secret settings. Redeploy the application and verify registration and resend with a mailbox you control.

Hosted registration and resend email the code to the owner. Sign-in uses email and password. Hosted password recovery needs its own email delivery integration.

## Build and verify

```powershell
npm run build
npm start
```

One build produces a standalone server, migration CLI, static assets, and an allowlisted service worker. The server listens on port 3000 by default.

```powershell
npx playwright install chromium
npm run verify
```

The verification script runs lint and import boundaries, Next.js and worker type checks, Vitest, disposable PostgreSQL, production build, and Playwright. Use `CHROMIUM_PATH` to select an installed Chromium executable. The database integration and browser tests create their own loopback clusters by default. An external integration database requires `MS_DB_TEST_EXTERNAL=1` and a confirmed fresh `ms_inventory_test`. See the [test register](development/TESTING-STATUS.md) for the checks actually run.

## Operations

| Command | Purpose |
|---|---|
| `npm run db:migrate` | Apply checksummed migrations under a PostgreSQL advisory lock |
| `npm run db:status` | List applied, pending and drifted migrations |
| `npm run db:seed` | Verify the local baseline using the existing seed check |
| `npm run db:backup` | Write a PostgreSQL custom-format archive to the ignored `.backups/` directory |

Backups require PostgreSQL client tools at least as new as the server, a dedicated `BACKUP_DATABASE_URL`, and protected storage. Set `PG_DUMP_PATH` if `pg_dump` is outside PATH. Keep archives encrypted and access-controlled. Validate restores in a disposable database and record measured recovery time and data loss before release.

Build the single application image with `docker build -t ms-inventory:local .`. [Compose](ops/compose.yaml) optionally runs PostgreSQL with a separate persistent volume. See the [release notes](ops/release.md) for migration mode, runtime secrets, probes and rollback.

The [delivery status](development/PROJECT-STATUS.md) records which screens and release controls are verified. The offline fallback is available. The local fixture verifies enrolled A06 capture and reconnect replay. Full offline coverage and cold vault recovery remain open. Staff sign-in remains gated on isolated MFA.
