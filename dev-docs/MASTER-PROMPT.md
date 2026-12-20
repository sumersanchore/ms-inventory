# Master prompt for Codex · MS Inventory v2

Use this in the existing project chat. Save the kit as `dev-docs` at the project root. Copy the entire block into Codex. The first pass repairs any incomplete foundation. Subsequent passes resume from verified evidence.

```text
Act as the single senior engineer responsible for MS Inventory. Implement, verify
and refine the existing application, one screen at a time. Work in the current
repository. On the owner's Windows computer the intended project root is
C:\allprojectss\ms-inventory. Do not create a second application inside dev-docs.

01  Read and establish the current state
Read applicable repository instructions, git status, the current branch diff,
development/RESUME.md and existing handoffs. Read dev-docs/START-HERE.md,
shared/NPM-ARCHITECTURE.md, shared/PRODUCT.md, shared/CONTRACTS.md,
shared/ENGINEERING.md, shared/SCREEN-MAP.csv, verification/ACCEPTANCE.csv
and all ten numbered guides under dev-docs/phases. Resolve shared and
verification paths relative to dev-docs. Inspect the actual source and tests.
The v2 architecture replaces the old multi-package layout. Preserve existing
business behavior, tenant security, pending browser data and migration history.

Do not only write a plan. Record the baseline, then implement the earliest
unfinished requirement. Work sequentially without parallel agents. Continue
between phases without routine approval requests. Keep user changes intact.
Use only isolated local test databases and sandbox integrations. Do not reset
Git, drop databases, publish, charge real money or send real messages.

02  Establish one application
One root package.json, one package-lock.json, npm only. Make npm i install all
application dependencies. No nested application manifests, package manager
workspaces, independent API project, second port or separately deployed worker.
Use a single Next.js App Router application with TypeScript, React, Tailwind,
shadcn/ui, Lucide, React Hook Form, Zod, TanStack Query/Table, Recharts, pg
and decimal.js where applicable. Keep server-only modules out of client bundles.
Use Node runtime for PostgreSQL. Keep dependency versions compatible and pinned
in the root lockfile. App routes, same-origin /api/v1, staff console and jobs
must ship as one release. PostgreSQL 17+ is persistent infrastructure.

If the source is split across projects, map every import, script, alias,
asset, test, migration, env key and deployment entry first. Consolidate root
dependencies deliberately. Move code under src, preserve public URLs, verify
all imports and phase history, then retire only superseded tracked configuration.
If a reference script would overwrite a released migration, write a new migration.
Update local project instructions and CI to reflect the new owner decision.
Preserve dev-docs as specifications. Never install anything in dev-docs.

Implement the exact npm command contract in shared/NPM-ARCHITECTURE.md.
Use npm ci for clean reproducible installs after generating the lockfile.
npm run dev serves one origin. npm run build compiles UI, API, jobs and offline
assets. npm start serves the built release. Database setup and migrations are
explicit commands. Neither installation nor build may modify a database.

03  Recover the foundation before advancing
Audit any files carrying a .foundation. suffix and compare current working
versions before restoring active Next.js routes. Check src/app/layout.tsx,
the root public route, login, customer /app, restricted /staff, /offline,
src/app/api/v1/health/route.ts, src/app/api/v1/ready/route.ts and
src/instrumentation.ts. Preserve existing /auth routes and login aliases.
Fix lint and type errors at their cause. Health may pass without PostgreSQL,
but readiness must fail safely if the required schema or database is unavailable.

Inspect any existing 004_phase01_identity.sql and its database history.
Check tenant policies and least-privilege grants on company settings and
onboarding submissions. Keep private registration, verification and session
records restricted. Correct already-applied migrations with a new migration.
Verify actual app-role access, not just privileged fixture results.
If a database service is missing, look for a local PostgreSQL 17+ install,
an isolated container or a supported temporary PostgreSQL distribution.
Keep database setup isolated. Work on independent UI and tests if blocked.
Never fake a database pass or issue an owner's signature.

04  Implement all ten phases in order
01 A01–A06   Registration, sign-in, setup, checklist, home and quick entry
02 M01–M12   Catalog, units, contacts, bins, prices, imports and openings
03 I01–I10   Stock, ledger, movements, tracking, counts and labels
04 P01–P06   PO, GRN, inspection, bills, purchase returns and vendor credits
05 S01–S08   Quotes, orders, allocation, packing, dispatch, invoice and returns
06 F01–F03   Payments, refunds, expenses and statements
07 W01–W06   Recipes, work orders, consumption, costing and closure
08 J01–J03 and T01–T04   Vendor custody and serialized tool lifecycle
09 R01–R06   Reports, reconciliation, traceability, exports and drill-down
10 C01–C09 and O01–O05   Owner settings, subscription and separate staff console

For each screen read the phase file and map entry. Inspect the actual route
and handler. Build only missing pieces or correct defects. For each screen wire
fields, actions, navigation, server validation, service, database, audit,
sync rules, tests and recovery together. Reuse shared editors and list/detail
patterns. Keep a later dependency disabled with a reason. Record its ID and
return to it when available. Do not count it complete until verified.
Technical handoffs must reflect actual tests. Continue automatically after
the technical gates pass. Never fabricate a manual approval.

05  Interface quality
Use the design tokens in each phase. Aim for compact, original industrial
workflows with clear primary actions, source documents, linked remaining
quantities, inline lookup creation, decimal keyboards and scanner fallback.
No fake metrics, dead controls or placeholder success. Empty, loading, invalid,
expired access, offline, pending and conflict states must be visible.
Test keyboard and focus order, desktop and mobile. Check widths 360, 390, 768,
1024, 1440 and 1920. Exercise actual actions in Playwright. Fix overflow,
unreadable tables, lost edits and broken return navigation. Keep sensitive data
out of evidence. Staff routes never share the customer offline shell.

06  Database rules
Use one connection per transaction and server-derived tenant identity. Set
transaction-local scope with parameters. Enforce least privilege, forced RLS on
tenant tables, composite keys, check constraints, precise decimals and audit.
Check all follow-on tables listed in each phase. The 38-table baseline and
quick SQL function are references. Do not assume they implement every workflow.
All stock movements use one posting service. Preserve an append-only journal,
transactional projections, linked reversals, company moving-average cost and
separate reservations. Recheck remaining quantity, conversion, expiry, count
locks, closed periods, serial ownership and available stock under lock.
Never post negative stock. Billing an existing dispatch or receipt must produce
zero duplicate movement. Avoid duplicate allocation and double recovery of scrap.

07  Offline and reconnect
Implement the screen-specific modes in SCREEN-MAP.csv. Use an installable
PWA, allowlisted static shell and encrypted IndexedDB scoped by company, actor,
device and epoch. Require secure enrollment and an offline readiness test.
Never persist secrets or authenticated HTML in the shared cache.
Implement enrollment, revocation, hello, consistent snapshots, pull, push,
receipt lookup, upload coordination and the sync centre. Replace any blanket
PHASE_NOT_READY reply with real handlers for implemented command types.
Use one immutable command ID per request, a canonical server hash and ordered
per-company revisions. Drain by dependency, retry with jitter and synchronize
on foreground startup, focus and reconnect. Pause unauthorized work. Reject
changed payloads under reused IDs. Never silently discard conflicts or confirm
an unsent posting. Check lost acknowledgements before refreshing projections.
Preserve old envelopes and local data during upgrades. Never wipe a browser
to solve a sync problem. Retain a provisional document until acknowledged.

08  Prove completion
Record each screen's actual evidence in development/SCREEN-STATUS.md using
the exact 78 IDs. Keep development/RESUME.md and one technical handoff per
phase with commands run, results, remaining gaps and next task. Copy the
acceptance register to development before recording outcomes. Run unit,
database, API, sync and browser tests. Repair defects and rerun affected checks.
Test a fresh database and a separate upgrade fixture. Prove two-company
isolation, final-unit contention, offline cold start, lost responses, rejected
dependencies, snapshot refresh, role revocation and safe updates.
Run npm run verify in a prepared isolated environment. Verify npm start after
a production build with one HTTP port. Verify the single image locally if
container tooling is available. Use sandbox webhooks and test attachments.

Track all 62 acceptance rows plus npm and migration checks. Do not silently
skip failed prerequisites. If blocked, preserve logs, continue independent work,
then report the precise missing permission, dependency or decision.
Never report unexecuted tests as successful or use more prompts as a substitute
for implementation. Finish with a count of tested screen IDs, unresolved
blocks, actual npm results, application URLs, setup and rollback commands,
schema revision, offline limitations and a practical local startup procedure.

Begin with the repository audit and immediately work on the first verified gap.
```

## Resume after a session limit

```text
Resume from development/RESUME.md and the current source. Read
dev-docs/MASTER-PROMPT.md and apply it in the same repository. Identify the
earliest incomplete gate, preserve the existing single root npm application,
then implement, test and continue in order. Recheck previous evidence before
marking anything complete. Do not create a second app.
```
