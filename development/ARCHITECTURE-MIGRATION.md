# Architecture migration

The active tree already follows the root npm architecture. The [Phase 00 handoff](handoffs/phase-00.md) retains the earlier workspace evidence. The [Phase 01 handoff](handoffs/phase-01.md) records the root cutover and local startup evidence.

| Previous responsibility | Active location |
|---|---|
| Web package and dependency installation | Root `package.json` and `package-lock.json` |
| Customer, public and staff frontend | `src/app`, `src/components` and `src/client` in one App Router project |
| REST API and background jobs | `src/app/api/v1`, `src/server`, and `src/instrumentation.ts` on the same server |
| Shared client contracts and domain rules | `src/validations` and `src/lib/domain`, imported through the root TypeScript alias |
| PostgreSQL client and migration sequence | `src/database`, with the migration CLI bundled by `scripts/bundle-db.mjs` |
| Offline and worker bundle | `src/offline`, `src/sw`, and `scripts/build-sw.mjs` |
| Tests and deployment | Root verification scripts, `tests`, `Dockerfile`, and `ops/compose.yaml` |

The previous package migration required no additional source moves in this pass. Root verification now includes the reference kit and outbox commands. The database upgrade path retains prior migration SQL and adds verification resend as migration 013.
