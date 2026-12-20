# MS Inventory · Full-stack development kit v2.0

**One root package.json · npm · One Next.js build · PostgreSQL 17+ · Encrypted offline queue**

Start with [MASTER-PROMPT.md](MASTER-PROMPT.md). The first block is the complete Codex instruction. All ten phase guides include their original fields and layouts plus per-screen source paths, backend actions, database relations, offline behavior, linked screens and acceptance checks.

## Install the documentation safely

1. Extract the ZIP to a temporary directory. It contains one folder named `dev-docs`. Keep this folder name.
2. For the existing project at `C:\allprojectss\ms-inventory`, inspect the old dev-docs for local edits. Preserve a backup **outside** the working tree. Put the new folder at `C:\allprojectss\ms-inventory\dev-docs`. Avoid nesting it inside the previous folder. Leave the application's source, environment files, handoffs, database history and root manifest intact.
3. Open the project root in Codex. Run the following optional check with Node 24 LTS. It does not touch the application or require a database.
4. Paste the first block in [the master prompt](MASTER-PROMPT.md). Start from the first verified gap. Use [the recovery and npm guide](shared/NPM-ARCHITECTURE.md) to consolidate an existing project. Follow the 10 phase files in order.

```bat
cd /d C:\allprojectss\ms-inventory
node dev-docs/verification/check-kit.mjs
```

## Which file should I open?

| Need | File |
|---|---|
| Start, repair or resume development | [Advanced master prompt](MASTER-PROMPT.md) |
| Consolidate an existing split application | [Root layout, npm scripts and migration plan](shared/NPM-ARCHITECTURE.md) |
| Review user journeys | [Product requirements](shared/PRODUCT.md) |
| Find a screen by ID, route, handler or offline mode | [78-row screen map](shared/SCREEN-MAP.csv) |
| Implement the data model and sync | [Engineering guide](shared/ENGINEERING.md) and [API contract](shared/CONTRACTS.md) |
| Read extracted source examples | [SQL foundation](postgres/001_core.sql), [posting function](postgres/002_quick.sql) and [outbox](offline/offline.mjs) |
| Verify the reference files | [Test instructions](verification/RUN.md), [database smoke test](verification/smoke.sql), [reconciliation](verification/reconcile.sql) and [browser test](verification/outbox-check.cjs) |
| Record project results | [62 acceptance cases](verification/ACCEPTANCE.csv) and [handoff template](shared/HANDOFF.md) |

## Phases

| File | Screens | Outcome |
|---|---:|---|
| [01 Access and Home](phases/01-Foundation-and-onboarding.md) | 6 | Repair routes and prove enrollment, sign-in, first-run setup and offline boot. |
| [02 Items and opening balances](phases/02-Item-masters-and-migration.md) | 12 | Define items, conversions and prices. Validate the opening import once. |
| [03 Inventory and scanning](phases/03-Inventory-and-scanning.md) | 10 | Trace stock from receipt to issue, transfer or count across devices. |
| [04 Purchases and inspection](phases/04-Purchasing-and-inspection.md) | 6 | Match partial deliveries and inspections to approved bills. |
| [05 Sales and dispatch](phases/05-Sales-and-dispatch.md) | 8 | Reserve, dispatch and invoice once, including partial and direct flows. |
| [06 Payments and expenses](phases/06-Payments-expenses-and-statements.md) | 3 | Allocate payments and credits without a second inventory movement. |
| [07 Production](phases/07-Production-and-costing.md) | 6 | Trace actual material cost through WIP, output and scrap. |
| [08 Job work and tools](phases/08-Job-work-and-tools.md) | 7 | Reconcile vendor materials and serialized tools held outside the store. |
| [09 Reports](phases/09-Reports-and-analytics.md) | 6 | Trace totals to source rows and export an authorized snapshot. |
| [10 Settings and staff operations](phases/10-Settings-billing-and-platform-operations.md) | 14 | Manage plans, security and the isolated staff console in the same app. |

**Before Phase 01** verify the root manifest, supported runtime, schema history, active Next.js files and one-port development server. **After Phase 10** run the full regression matrix and a production build. These two checkpoints are included in the master prompt without adding extra phase files.

## Application commands

The ZIP contains instructions, reference code and tests. The root application manifest is created or updated in the project by the development agent. No nested package.json belongs inside this documentation folder. After the application scripts and environment are ready, run commands only from the project root.

| Task | Root command |
|---|---|
| Install the full application | `npm i` |
| Check schema revisions | `npm run db:status` |
| Set up a fresh isolated development DB | `npm run db:setup` |
| Upgrade an existing development schema after review | `npm run db:migrate` |
| Start development | `npm run dev` |
| Build the complete release | `npm run build` |
| Serve the built app | `npm start` |
| Verify all layers on prepared fixtures | `npm run verify` |

PostgreSQL is persistent infrastructure. It must be available and configured separately. Do not run the fresh setup against an existing customer database. Standalone offline entry requires prior enrollment on the device. Official postings require a successful server response.

**Release checks.** The [checksum manifest](SHA256SUMS.txt) covers every bundled file except itself. The reference checks do not prove completion of a local application. Record real status in development/ outside this folder.
