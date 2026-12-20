# MS Inventory delivery plan

## Phase 00 evidence - 20 December 2026

Phase 00 delivered the single-image source layout, workspace, shared packages, operational probes, offline primitives and tests. Docker execution and independent release review remain open. The reviewed source archive is the reference for this handoff. See the [handoff](handoffs/phase-00.md).


**Planning baseline · 20 December 2026**  
Start with [readiness and status](PROJECT-STATUS.md). Review [decisions](DECISIONS.md), [screen ownership](SCREEN-STATUS.md), [API contracts](API-REGISTRY.md), [database design](DATABASE-PLAN.md), [offline behavior](OFFLINE-SYNC-STATUS.md) and [verification](TESTING-STATUS.md). Original requirements remain in [dev-docs](../dev-docs/START-HERE.md).

## Product and release boundary

One named owner operates one industrial business per subscription, across multiple warehouses and individually enrolled devices. Other companies share infrastructure under enforced isolation. Workers, suppliers and customers are records. Named platform staff use a separate MFA console. The shortest paths are Home → Receive purchase → P02 and Home → Sell now → S06. Preserve the same document chain as the full workflows, with optional payment handled separately. Every balance must explain its source.

Build for workshops, manufacturers, fabricators, suppliers and distributors. Keep daily navigation compact, enable production, job work and tools independently, and hide unavailable actions. Support one India pilot registration, INR and company-local dates as configurable defaults. Exclude full accounting, statutory filing, marketplace and third-party accounting sync, carrier shopping, customer portals, multi-user approvals and advanced scheduling from this scope.

## Single-package application

| Area | Responsibility |
|---|---|
| `src/app` | Public, owner, staff, offline and versioned API routes, preserving existing URLs |
| `src/components`, `src/hooks`, `src/client` | Shared UI, client providers and browser hooks |
| `src/validations` and `src/lib/domain` | Versioned wire schemas and pure stock and financial rules |
| `src/server` and `src/database` | Sessions, services, jobs, PostgreSQL pool and checksummed migrations |
| `src/offline`, `src/sw`, `public` | Encrypted storage primitives, service worker and public assets |
| `tests` and `scripts` | Vitest, disposable PostgreSQL, Playwright and root commands |
| Root `Dockerfile` and `ops/compose.yaml` | One application image and separate persistent PostgreSQL storage |

Use the root npm manifest and lockfile. Run `npm ci` for a reproducible install, `npm run verify` for verification, and `npm run build` once for the standalone release. Route Handlers delegate to server-only services and browser code uses client-safe modules. The stack remains a single deployment with same-origin REST, PostgreSQL and background jobs in the Node application.

## Twelve phases in execution order

Each phase requires the preceding reviewed handoff. References in the first column contain detailed fields, phone layouts, handler rules and review prompts. The acceptance examples below complement the full [test register](TESTING-STATUS.md).

| Phase | IDs | Delivery and dependencies | Exit evidence |
|---|---|---|---|
| 00 Initialization | — | Select runtime and package manager, establish workspace, dependency boundaries, environment validation, CI, migration runner, test harness, Docker and Compose. Leave feature screens for 01 | Reproducible frozen install, checks, standalone build, startup, health and safe migration rehearsal |
| [01 Foundation](../dev-docs/phases/01-Foundation-and-onboarding.md) | A01–A06 | Verified identity and recovery, atomic setup, one default warehouse, resumable checklist, guarded owner and staff shells, Home, Quick entry, device and sync services | Interrupted setup yields one company. Two-tenant denial, cold offline launch and revoked/expired lease checks. Preserve unavailable shortcut drafts |
| [02 Masters](../dev-docs/phases/02-Item-masters-and-migration.md) | M01–M12 | Catalog, variants, units, parties, employees, locations, prices and staged imports. Build common posting service before openings | X01 produces 1,480 kg and ₹88,800 once. Reconcile before live movement. Test duplicate offline SKU repair |
| [03 Inventory](../dev-docs/phases/03-Inventory-and-scanning.md) | I01–I10 | First operational path A06 → I03 → I01 → I04 → I02. Add transfers, freezes, counts, adjustments, recalls, reorder suggestions, QR and Code 128 | X06 and concurrent last unit, lost acknowledgement, scan and ledger tests. Carry I09 draft link to 04 |
| [04 Purchasing](../dev-docs/phases/04-Purchasing-and-inspection.md) | P01–P06 | Connect I09 and Home. Direct or ordered receipt, inspection, replacement, bill, return, credit and supply proof | X02 through 100 accepted and ₹1,000 payable. Prevent duplicate billing. Defer payment to 06 |
| [05 Sales](../dev-docs/phases/05-Sales-and-dispatch.md) | S01–S08 | Quote, reserve, backorder, external supply, pack, dispatch, invoice, return and credit. Combine online dispatch and invoice atomically | X03–05, release unused reservations, verify direct supply has zero warehouse legs and invoice replay never ships twice |
| [06 Settlements](../dev-docs/phases/06-Payments-expenses-and-statements.md) | F01–F03 | Cash and credit allocation, advances, refunds, expenses, cost links and party statements | Finish trade integrations. ₹600 payment leaves ₹400, reversal restores ₹1,000. Race allocations and stale evidence |
| [07 Production](../dev-docs/phases/07-Production-and-costing.md) | W01–W06 | Pin BOM revision, scale order, issue to custody, consume into WIP, trace lots, cost partial runs and recover scrap | X07 yields two units at ₹340 each and zero residual WIP. Reject cycles and unresolved closure |
| [08 Job work and tools](../dev-docs/phases/08-Job-work-and-tools.md) | J01–J03, T01–T04 | Reconcile vendor input equivalents and charges. Track serialized tools, employee custody, damage and service separately | X08 blocks closure with 10 kg pending. X09 blocks duplicate checkout and unapproved reissue |
| [09 Analytics](../dev-docs/phases/09-Reports-and-analytics.md) | R01–R06 | Reuse confirmed 02–08 data for Home, valuation, demand, margins, factory and exception reports. Add scoped asynchronous PDF/XLSX exports | Replay X01–09, drill R03 → I01 → I02 → P02. Match cutoff and units, check 10,000-SKU plans and revoked downloads |
| [10 Controls](../dev-docs/phases/10-Settings-billing-and-platform-operations.md) | C01–C09, O01–O05 | Configure alerts, safe draft automation, tax, series, inventory, ownership, subscription, data and consent. Staff metadata, billing, offers, support and health | X10, all D cases, out-of-order webhooks, immediate grant revocation, isolated restore and rollback evidence |
| 11 Release | All 78 | Integrate all modules and repeat candidate-wide security, hardware, performance, upgrade and recovery tests. Review pilot and regulated outputs | All applicable checks evidenced, no unexplained variance, signed import, reviewed roles, tax approval before regulated use, canary and recovery sign-off |

## Execution and operations

For each screen trace a realistic example through form, contract, service, database, sync and resulting reports. Deliver UI states, validation, permissions, migrations, failure recovery, automated tests and evidence together. Review independently, rerun prior regressions and record delayed integrations against the receiving phase. Use [AGENTS.md](../AGENTS.md) for the exit checklist.

Run a bounded poller once per Node process behind runtime guards. Schedule from authorized company scope. Claim small due batches with FOR UPDATE SKIP LOCKED, commit leases, then perform external work with idempotency keys. Acknowledge matching tokens only. Retry expired leases with bounded backoff and surface dead letters. Track pool waits, stream contention, job age, error rates, sync lag, conflicts, reconciliation and recovery lag without sensitive payloads.

Build standalone output, workspace traces, public assets, offline manifest, migrations and runner into one immutable digest. Inject secrets at runtime. Run that digest once in migration mode with restricted release credentials, then application mode behind HTTPS on port 3000. Liveness excludes DB. Readiness checks pool, schema and required services. Stop new leases and drain on shutdown. Canary receipt, replay, cross-tenant denial, offline reload and reconciliation before rollout. Revert to the prior compatible digest on failure while preserving additive schema and queues. Scale identical replicas only after measurement.
