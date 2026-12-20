# Single-package npm architecture

Version 2.0 · MS Inventory · Windows development and Linux deployment

This is the active architecture for the ten phase guides. The development kit lives inside `dev-docs/`. The application lives one level above. The kit does not include a second installable project.

## One application contract

| What the owner runs | Required behavior |
|---|---|
| `npm i` | Install the entire project from the root manifest and update the root lockfile as needed. No database mutation. |
| `npm ci` | Install the committed dependency graph on a clean build or CI runner. |
| `npm run db:setup` | Verify an authorized local development target and initialize missing schema versions under a lock. Never drop or reset data. |
| `npm run dev` | Serve UI, staff routes and API at one origin, normally http://localhost:3000. |
| `npm run build` | Produce one optimized Next.js application and its versioned offline assets. Do not open a database transaction at build time. |
| `npm start` | Start the production build in one Node process. Jobs use the same process. |
| `npm run verify` | Run lint, types, unit tests, isolated database tests, build and browser tests against that build. |

Configure PostgreSQL and secrets separately. Node modules cannot provision a reliable production database. Local PostgreSQL 17+ is sufficient without Docker. A production release is one application image connected to a durable database and optional private file storage.

## Target layout

```text
ms-inventory/
  package.json                  only maintained application manifest
  package-lock.json             only project dependency lock
  next.config.ts
  tsconfig.json                 @/* maps to ./src/*
  eslint.config.mjs
  .env.example                  values omitted
  Dockerfile
  compose.yaml                  optional local infrastructure
  src/
    app/
      layout.tsx
      page.tsx                  entry or redirect
      auth/                     /auth/* registration and sign-in
      app/                      /app/* owner screens
      staff/                    /staff/* separately authorized
      offline/                  /offline static boot
      api/v1/                   /api/v1/* route.ts
    instrumentation.ts          guarded Node job loop
    components/                 shell, editors, tables and controls
    features/                   UI by business area
    hooks/  providers/  lib/  types/  utils/
    validations/                shared request and response schemas
    domain/                     pure posting and costing policies
    server/
      auth/  services/  repositories/  jobs/  security/
    database/
      connection.ts  migrations/  seeds/
    offline/                    shell source, queue, replica and sync
  public/                       static assets and generated worker
  scripts/                      npm entry points
  tests/                        unit, db, e2e, sync and fixtures
  dev-docs/                     this specification kit
  development/                  handoffs, decisions and evidence
```

**URL preservation.** Each path in SCREEN-MAP.csv is a public URL. Next.js route groups in parentheses do not add URL segments. The owner path `/app/a05-overview` therefore needs `src/app/app/a05-overview/page.tsx` or an equivalent layout with an explicit app segment. Use one page per URL. Keep an existing `/login` alias or redirect it to `/auth/a02-access`. Route `/app` to Home or unfinished setup. Use staff guards for every staff page and API, even when shared code is used. Treat `/offline` as a public static boot page that displays business data only after vault authorization.

**Imports.** Use `@/components`, `@/features`, `@/validations`, `@/domain`, `@/server`, `@/database` and `@/offline`. Server files that use pg, runtime secrets or authentication internals must be marked server-only. Keep validation utilities used by the browser free of database imports. Next Route Handlers parse input and call services. Services use repositories on a single transaction client. Shared UI never owns stock math that the server must enforce.

## Root manifest merge template

Merge these scripts into the application's existing root manifest. Keep compatible dependencies, scripts, configuration and install metadata. This excerpt is a target contract. Implement the referenced Node modules and test configurations before running the commands. Never save a second manifest in dev-docs.

```json
{
  "name": "ms-inventory",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build && node scripts/build-offline.mjs",
    "start": "next start",
    "lint": "eslint src scripts tests --max-warnings=0",
    "typecheck": "next typegen && tsc --noEmit",
    "test": "vitest run --config vitest.config.ts",
    "test:db": "node scripts/test-db.mjs",
    "test:e2e": "playwright test",
    "test:outbox": "node dev-docs/verification/outbox-check.cjs",
    "db:setup": "node scripts/database.mjs setup",
    "db:migrate": "node scripts/database.mjs migrate",
    "db:status": "node scripts/database.mjs status",
    "db:seed": "node scripts/database.mjs seed",
    "db:backup": "node scripts/database.mjs backup",
    "check:kit": "node dev-docs/verification/check-kit.mjs",
    "verify": "npm run check:kit && npm run lint && npm run typecheck && npm test && npm run test:db && npm run test:outbox && npm run build && npm run test:e2e"
  }
}
```

- Use an actively supported Next.js version with `next typegen` and compatible React and Node versions. For an older supported release that lacks typegen, use its supported type-generation method before `tsc --noEmit`. Pin the chosen Node and npm versions in project tooling and CI. Choose Node 24 LTS initially if compatible. Keep npm's default lockfile at the root.
- Add compatible production dependencies for Next.js, React, React DOM, pg, Zod, decimal.js, the selected authentication and UI libraries, charts, form handling and data fetching. Use project dev dependencies for TypeScript, type declarations, lint tools, Vitest, Playwright and Tailwind build tools. Include `playwright` for the standalone browser check and `@playwright/test` for application tests at compatible versions. Version and test all required third-party libraries.
- Configure Vitest to target only intended unit files. Configure the DB runner to require TEST_DATABASE_URL and an isolated target. Configure Playwright to start one already-built `npm start` server with disposable test configuration, a readiness timeout and no silent reuse of an unrelated running server. Require the Chromium binary in CI. Production builds must not seed test records.
- `scripts/build-offline.mjs` emits a manifest and worker for the final hashed static chunks and eligible offline routes, including lazy dependencies. Generate in an atomic step before serving or copying runtime files. Include a stable worker registration path and conservative cache headers. Exclude private HTML, staff pages, API payloads and customer-specific documents. Test first install, cold start, browser upgrade and reconnection against a production build.
- `scripts/database.mjs` must explicitly load the correct environment for a standalone Node script. Use Node's supported env loading or an explicit root loader such as `@next/env`. Guard setup, seeds and tests against production targets. Use migration credentials only for schema changes. Acquire an advisory migration lock, apply checksummed pending SQL in order and report versions. Preserve SQL files that manage their own transaction boundaries. Backups use approved tools and must fail visibly when unavailable. Never print secrets.
- Use cross-platform Node file and child-process APIs. Avoid shell-specific path assumptions, inline environment assignments, build scripts that require Bash and automated postinstall migrations. All commands run from the project root.

## Recovery for the existing Windows project

1. Check the current working tree and active routes. Record the original script names, import aliases, dependency ranges, environment files, migrations, pending browser storage design and build output. Do not reset unrelated work. Keep a recoverable copy of local changes before consolidating.
2. Merge dependencies and source from the former split project into root paths. Resolve version conflicts and path casing. Move private shared modules into `src/server` or `src/database` and browser-safe code into `src/domain`, `src/components` and `src/validations`. Remove obsolete local package references and secondary manifests only after preserving their code and scripts. Generated files under build and dependency directories are excluded from the source manifest count.
3. Compare files named `*.foundation.*` against any active replacements. Next needs recognizable filenames such as `layout.tsx`, `page.tsx`, `route.ts` and `src/instrumentation.ts`. Resolve collisions individually. Check public, owner, staff and offline entry pages and health and readiness endpoints. Fix lint failures at the source. Never restore a duplicate root route.
4. Inspect applied migration IDs first. If an equivalent of `001_core.sql` or `002_quick.sql` is already present, do not create conflicting baseline versions. If `004_phase01_identity.sql` exists, verify inv.company_settings and inv.onboarding_submission policies, grants and scoped keys, and restrict access to session and verification storage. Use the next unused version for corrections. Test with a non-owner app role and separate companies.
5. Recover missing onboarding screens, device and sync endpoints. Maintain the same origin, stable vault identity, service worker scope and command versions across cutover where possible. If the origin changes, require a safe pending-data reconciliation plan before retiring the old origin. Never assume a new origin can read the previous IndexedDB.
6. Generate the new root lock with `npm i` after merging metadata. Verify reproducibility with `npm ci` in a clean copy. Update CI, Docker, root instructions, lint paths and test discovery. Check that no application script changes directory to a second frontend or API package. Preserve all useful historical handoffs. Write accurate Phase 00 and 01 recovery notes before claiming readiness for later phases.

## Local commands after the application and scripts exist

First install and configure the environment in Command Prompt. Copy the example only when no local configuration exists. Supply real local-only settings through ignored files. Never share these values with a coding agent in chat.

```bat
cd /d C:\allprojectss\ms-inventory
node --version
npm --version
npm i
if not exist .env.local copy .env.example .env.local
```

Set DATABASE_URL to a local application-role connection. Supply MIGRATION_DATABASE_URL only to authorized setup or migration commands. TEST_DATABASE_URL must address a separate disposable test database. Set SESSION_SECRET, authentication settings and sandbox-only integrations as needed. Then run the following from the root.

```bat
npm run db:status
npm run db:setup
npm run dev
```

The development start command stays in the foreground. Stop it before starting production or running browser tests on the same port. Seed only when explicit fixture data is wanted. Use `npm run db:migrate` for an existing initialized development schema after review.

```bat
npx playwright install chromium
npm run verify
```

For an independent production build and launch, use the following. The verification command above already performs the build, so an unchanged verified artifact can be started directly.

```bat
npm run build
npm start
```

## One release and rollback

Use the standard Next.js server output with `next start` for this contract. Keep the default build output and avoid static export. Use a multi-stage Dockerfile with `npm ci` then `npm run build` in the builder. Copy the production build, public worker assets, runtime configuration, root manifest, lockfile, runtime dependencies, SQL scripts and migration runner into one non-root image. Keep the migration runner executable without dev-only packages. No production secrets belong in layers.

Run schema migration once under an authorized pre-release job using the same image. Launch the application with `npm start`. Expose only the app origin and use a persistent private PostgreSQL service. Prevent background polling during build, migrations and test fixtures. Acquire durable database leases before processing jobs. Roll back to a compatible image after checking the database revision and pending offline envelopes. Never remove historical data to force a rollback.

**Operational checks.** Liveness must work independently of database availability. Readiness returns an unavailable result when PostgreSQL or the required schema is missing. Use a single process on one port, verify application and API routes together, and require appropriate authorization when reading customer data. Run recovery drills and verify database backups independently.
