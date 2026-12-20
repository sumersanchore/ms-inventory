# Industrial inventory SaaS

**Full-stack development kit 1.0** • 10 ordered phases • 78 screens • one application release

Start with [Phase 01](phases/01-Foundation-and-onboarding.md). Implement one vertical slice at a time in a single pnpm workspace. Each phase combines interface layouts, form fields, API operations, PostgreSQL relations, offline behavior, examples, test conditions and prompts for implementation, review and handoff.

## First 15 minutes

1. Extract the entire folder. Keep it together for relative links. Place a copy in `docs/inventory-kit` inside your development repository.
2. Read [the product requirements](shared/PRODUCT.md), [the engineering decisions](shared/ENGINEERING.md) and [the implementation contract](shared/CONTRACTS.md). Review the [screen map](shared/SCREEN-MAP.csv) to find a specific workflow.
3. Verify the reference code against an empty disposable database using [the run guide](verification/RUN.md). Run the web queue check independently. No business data or production credentials are needed.
4. Paste the kickoff prompt below into your code assistant with repository access. For later phases, change the number and provide the prior signed-off handoff. Start a fresh review after each implementation. Retain the generated phase evidence in your own repository.

## Ten integrated files

| Phase | Screens | Completion objective |
|---|---:|---|
| [01 Foundation and onboarding](phases/01-Foundation-and-onboarding.md) | 6 | Deliver a deployable workspace, authentication and offline boot before building transaction screens. |
| [02 Item masters and migration](phases/02-Item-masters-and-migration.md) | 12 | Let an owner move from a spreadsheet to a reconciled inventory with traceable source rows. |
| [03 Inventory and scanning](phases/03-Inventory-and-scanning.md) | 10 | Move, count and trace stock while ensuring every visible quantity can be explained. |
| [04 Purchasing and inspection](phases/04-Purchasing-and-inspection.md) | 6 | Support fast direct receipts and the complete PO, inspection, bill and return path with no duplicated stock. |
| [05 Sales and dispatch](phases/05-Sales-and-dispatch.md) | 8 | Reserve, dispatch, invoice and return goods without reducing on-hand twice. |
| [06 Payments expenses and statements](phases/06-Payments-expenses-and-statements.md) | 3 | Settle invoices and bills without allowing a stale device to allocate the same money twice. |
| [07 Production and costing](phases/07-Production-and-costing.md) | 6 | Follow material into work in progress and back into finished goods at actual run cost. |
| [08 Job work and tools](phases/08-Job-work-and-tools.md) | 7 | Track materials sent outside and tools issued to workers through separate, auditable custody paths. |
| [09 Reports and analytics](phases/09-Reports-and-analytics.md) | 6 | Make every dashboard and report total traceable to its business rows and posting cutoff. |
| [10 Settings billing and platform operations](phases/10-Settings-billing-and-platform-operations.md) | 14 | Ship the owner preferences, subscriptions, support and isolated staff controls in the same release. |

## Kickoff prompt

```text
Build phase 01 in the current repository. Read docs/inventory-kit/START-HERE.md,
the three shared specification files and the phase 01 file. Use its implementation
prompt and per-screen handler rules. Review the existing project before editing.

One Next.js application image must serve the owner workspace, isolated staff area,
API and job loop. Use PostgreSQL 17+ and encrypted IndexedDB. Keep tenant scope
server-derived. Apply the baseline migration once to a new isolated database only.
Do not overwrite existing migrations, data or established project conventions.

Implement the vertical slice and test it. Do not simulate completed features.
Use the review prompt as a separate pass. Report evidence, deferred checks and
the release impact. Save a phase handoff before moving to the next file.
```

## Source of truth

- The numbered files define build order and specific offline modes. The engineering milestones are checkpoints across those files. When older wording differs, use the per-screen contract and preserve the stricter stock, access and financial safeguards.
- The ZIP includes the updated product requirements and the complete engineering guide. The phase files retain the ten original screen sets and integrate their backend requirements. There is no need to import the earlier ZIP.
- The SQL and browser module are working reference components. The kit is a development specification. You still need to implement the application, all follow-on migrations, the service worker, secure key provisioning, HTTP integration and production controls.
- Commercial settings such as INR pricing, tax treatment, grace periods and offline lease duration are pilot assumptions. Confirm them before live use.

## Checklists and source files

| Path | Use |
|---|---|
| [Shared contract](shared/CONTRACTS.md) | Monorepo boundaries, command semantics, status codes and release sequence |
| [Engineering guide](shared/ENGINEERING.md) | 15 sections including data model, offline reconciliation, security, deployment and scaling |
| [Schema](postgres/001_core.sql) and [quick handler](postgres/002_quick.sql) | Baseline PostgreSQL references, also embedded in the engineering guide |
| [Browser module](offline/offline.mjs) | Encrypted outbox, dependency ordering, retries and single-drain lock |
| [Acceptance register](verification/ACCEPTANCE.csv) | 40 phase checks plus 10 product and 12 resilience cases. All begin pending for the new implementation |
| [Handoff](shared/HANDOFF.md) | Copy for each completed phase |
| [Integrity manifest](SHA256SUMS.txt) | SHA-256 for each bundled file except the manifest itself |
