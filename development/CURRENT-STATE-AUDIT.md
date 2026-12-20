# Current state audit

The active source already uses the v2.0 deployment shape. Git lists one application manifest and one lockfile at the root. Next.js is configured for standalone output and the release configuration builds one web application image. PostgreSQL uses separate migration and runtime credentials. A live instance and its migration status depend on the environment.

| Area | Observed source and evidence |
|---|---|
| Entry points | Root layout and public page, authenticated owner route group, isolated staff route group, static offline fallback, liveness, readiness, and instrumentation are active files. |
| Application routes | All 78 registered URLs have dedicated page sources. The [screen audit](SCREEN-AUDIT.md) records the matching handler paths and outstanding checks. |
| Runtime | Typed root npm scripts, Next.js App Router, strict TypeScript, ESLint, Vitest, Playwright, one Dockerfile and optional Compose PostgreSQL. |
| Identity | Owner sessions, recovery and company setup use PostgreSQL. The delivery integration is limited to local preview. Staff session issuance awaits isolated MFA. |
| Data | The 38-table reference schema is the historical baseline. The active application adds versioned migrations and uses the restricted runtime role. Migration and workflow evidence appears in the [database plan](DATABASE-PLAN.md) and [handoff](handoffs/phase-01.md). |
| Offline | The release has a static service worker fallback, encrypted storage primitives, device enrollment and server-side sync endpoints. The [offline register](OFFLINE-SYNC-STATUS.md) tracks readiness and recovery gaps. |
| Tests | The read-only kit check matched 27 checksums, 78 screens and 62 acceptance rows. Application and fixture results are maintained in the [test register](TESTING-STATUS.md). |

The working tree contained edits to offline integration, tests and historical reports at intake. Other changes appeared during the audit. Release evidence should reference the actual tested tree.
