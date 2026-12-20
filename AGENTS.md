# MS Inventory repository instructions

## Start here

Read [project status](development/PROJECT-STATUS.md), [master plan](development/MASTER-PLAN.md), [decisions](development/DECISIONS.md) and the preceding signed handoff. Inspect the working tree and preserve unrelated changes. Implement only the requested phase. Phases 00 and 11 wrap ten feature phases.

Treat [dev-docs](dev-docs/START-HERE.md) as read-only. Resolve references to docs/inventory-kit there. Read shared/PRODUCT.md, ENGINEERING.md, CONTRACTS.md, SCREEN-MAP.csv and the matching numbered phase before coding. Follow per-screen rules and retain the stricter stock, access and financial safeguards. Record conflicting requirements in development/DECISIONS.md. Keep original screen IDs.

## Architecture and code

- One root npm package and lockfile, one Next.js App Router application, one standalone Node image. Serve public, owner, isolated staff, /api/v1 REST and offline routes together. Run a bounded singleton poller using PostgreSQL leases and idempotent jobs. No separate API, microservices, Redis or Kafka.
- Use strict TypeScript and explicit boundaries. Browser code may import UI, contracts, offline and safe domain functions. Keep pg, secrets, authorization and providers server-only. Keep domain functions pure. Route Handlers validate with strict versioned Zod schemas and delegate to shared services. Reuse the same posting logic online and during replay.
- Use React Hook Form, TanStack Query and Table, Recharts, Tailwind CSS, shadcn/ui and Lucide React. Prefer shared accessible controls. Pin compatible versions and commit the npm lockfile. Never ship mock success or claim a simulated provider is live.

## Security and database

- One active owner per company, one company per subscription. Employees are records. Verify identity, company, device, epoch, entitlement, module and action on the server. Require isolated staff MFA, named roles, expiring revocable consent for scoped diagnostics and audited access. No offline staff area.
- Use HTTPS, secure HttpOnly cookies, origin and CSRF protection, CSP, rate limits and redacted logs. Scope files, jobs and exports, scan uploads and expire private links. Verify webhook signatures and deduplicate events. Never commit credentials or personal evidence.
- Follow [database plan](development/DATABASE-PLAN.md). Use PostgreSQL 17+, parameterized pg SQL, one checked-out client per transaction and transaction-local server-derived tenant context. Require forced RLS, composite tenant foreign keys, scoped UUIDs and least-privilege grants. Never run as owner or BYPASSRLS. Roll back before connection release on failure.
- Apply versioned checksummed additive migrations once under a release lock using separate credentials. Never edit released migrations, drop existing data or run reference SQL against an existing database. Use disposable databases for reference validation.
- Lock company, device, stream and affected records in stable order. Check generation, command hash, dependencies, expected versions, availability, periods, count freezes and tracking. Atomically commit receipt, number, revision, documents, movement legs, projections, audit and invalidations. Acknowledge after commit. Reverse posted facts by linked compensation.
- Use decimal.js and NUMERIC, decimal and bigint strings on the wire, company-time dates and server-ordered moving weighted average. Keep quantity and cost to six places, enforce unit precision and round money lines to paise. Prevent negative stock, duplicate serial ownership, over-allocation and stock movement by billing alone.

## UI and offline behavior

Use Inter, 8 px spacing, 6 px corners, 224 px sidebar, 60 px header and 24 px desktop gutters. Use #0859B6 primary, #14263D navigation, #F5F7FA canvas, #FFFFFF surface, #172B40 text, #11664D success and #A12222 error. Prefer one primary action, compact tables, tabular figures, searchable selects, preserved filters, keyboard and camera scanning. Collapse navigation at tablet widths. Below 768 px use Home, Items, Scan and More with 44 px targets. At 360 px use labelled cards and full-screen editors.

Show accessible loading, empty, no-match, error, confirmation, toast, pending and conflict states. Keep input after failure and focus the first invalid field. Preview physical and financial effects. Keep confirmed, reserved, pending and projected quantities distinct.

Follow [offline rules](development/OFFLINE-SYNC-STATUS.md) and the screen register. Cache only allowlisted static assets. Isolate encrypted IndexedDB vaults by company, actor, device and epoch. Require approved unlock and a verified baseline. Confirm local save only after durable commit. Preserve pending work across crashes, logout, revocation, upgrades and restore. Lock the whole foreground sync cycle across tabs. Retry unchanged IDs, reconcile ambiguous receipts before applying overlays, block failed dependents and require explicit corrections. PostgreSQL alone confirms postings.

## Verification and phase exit

1. Deliver each feature through UI, API, typed business logic, migrations, validation, authorization, offline behavior, sync and error recovery. Trace the phase example end to end.
2. Run applicable lint, typecheck, Vitest, PostgreSQL integration, Playwright, sync, build and prior regression checks. Exercise two companies, two devices, real deployment grants, concurrent posting, lost responses, cold launch and responsive widths. Follow [verification](dev-docs/verification/RUN.md) and [testing status](development/TESTING-STATUS.md). Require zero unexplained ledger differences.
3. Perform a separate review pass using the phase review prompt. Record actual results, test doubles, failures, deferred checks with owners and due phases, security impact, migration compatibility and rollback. Never mark untested work Completed.
4. After each phase review and update all eight development registers. Use Not Started, In Progress, Implemented, Tested, Blocked or Completed. Save development/handoffs/phase-NN.md from [HANDOFF.md](dev-docs/shared/HANDOFF.md) with redacted evidence and an acceptance copy. Require sign-off before advancing. Keep dev-docs unchanged.
