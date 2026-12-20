# Phase 00 handoff · 20 December 2026

**Status — Implemented.** Awaiting Docker execution and independent sign-off. No Phase 01 approval. No commit or image digest was issued. Phase 00 owns zero screen IDs.

## Scope and provenance

The workspace received parallel edits including business routes and later migrations during implementation. The isolated Phase 00 source and test evidence cover only the foundation pages, GET /api/v1/health, GET /api/v1/ready and three reviewed SQL files. Keep the separate source archive as the reproducible baseline. Do not run unrelated migrations. The original dev-docs references are unchanged.

## Evidence

- Windows, Node 24.24.0, pnpm 12.21.0, Next 16.5.3, React 19.3.1 and PostgreSQL 17.12. A clean frozen install resolved all nine workspace projects. Peer check passed after selecting ESLint 9 for plugin compatibility. ESLint 9 is deprecated and should be revisited when the plugins support the next major.
- Ran lint, workspace type checks including the service worker, boundary checks, Vitest, PostgreSQL integration, production build, start, local HTTP probes and Playwright. 27 unit tests, one database integration test and two Chromium checks passed on the isolated source. Browser coverage includes 1280 and 360 px. The installed headless shell revision 1259 was selected through CHROMIUM_PATH because Playwright expected 1260.
- Created a private scratch cluster on loopback port 55471 after verifying PostgreSQL version and data directory. Roles inv_migrator and inv_app are separate non-superuser logins. Applied 001_core, 002_quick and 003_runtime_grants once to ms_inventory_dev. Repeating skipped all three. Status showed no drift or pending files. Seed verified only. Under parallel edits an additional registry entry reached the original disposable test database. Left it intact and repeated clean validation on ms_inventory_test_00. Smoke rolled back and 37 tenant tables had forced RLS. No business tenants or confirmed totals exist.
- The application returned 200 from health and ready with the restricted role and three applied revisions. Missing configuration yields 503 from readiness. Playwright exercised responsive shells, offline navigation, cache exclusion, IndexedDB, Web Locks and encryption primitives. No real synchronized business postings, device enrollment or offline unlock are claimed.

## Open gates and rollback

Engineering must run the Docker build, migration and startup checks on a Docker-enabled host and record the image digest before Phase 01 approval. A CI workflow is included. Recheck coexisting edits before integrating the source. Restore the previous compatible application build on failure and preserve SQL history and device stores. Never reset a shared database. No prior production image exists.

Phase 01 owns authenticated onboarding, actual lease and vault lifecycle, two-company and two-device HTTP isolation, and full cold launch. Add 1024 and 1440 px evidence to the screen review. The 62 product acceptance cases remain open in the accompanying register. Independent review and release sign-off are pending.

## Root npm follow-up

The historical results above apply to the earlier baseline. The latest architecture decision and verification for the active root npm application are recorded in the [Phase 01 handoff](phase-01.md). Docker verification and release signatures remain open.
