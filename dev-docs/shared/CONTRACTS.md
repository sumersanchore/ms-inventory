# Implementation contract

## Single release boundary

Use a Next.js App Router project under apps/web and a single deployment pipeline. The admin, staff and API are routes in this app. All routes call the same domain services for their transactions. A long-lived Node instance runs a bounded poller. Give the poller a singleton startup guard in each process and distributed job leases in PostgreSQL. The database is persistent infrastructure with an independent recovery lifecycle.

```text
apps/web                Next.js owner, staff, public and /api/v1 routes
packages/ui             accessible shell, tables, forms, scan and sync states
packages/contracts      typed unions, shape validation, OpenAPI assets
packages/domain         pure inventory, money and conversion rules
packages/server         sessions, command registry, permissions, jobs
packages/db             pool, checksummed SQL migrations, scoped repositories
packages/offline        encrypted IDB, replica, outbox, schema migration
tests                   browser, integration and contract fixtures
ops                     one image definition, runtime config, migration runner
```

Keep shared package imports one-way. Browser imports UI, offline, contracts and client-safe domain functions. Routes call server services. Services use the database package. Never import pg, a provider secret or staff authorization decisions into browser code. Prefer one server-side command handler for both immediate online execution and later offline replay.

## Transport rules

1. Prefix screen service paths with /api/v1. Ordinary authenticated reads use GET. Filter and paginate using opaque cursors scoped to the query. Credential operations never enter the device queue. Registration and sign-in use separate rate-limited public routes.
2. For a versioned queued operation, call POST /api/v1/sync/push with deviceId, generation and commands. Each command supplies id, type, dependsOn and data. Queue immutable, validated payloads. Always recheck authorization server-side. Use UUIDs for records and command IDs, decimal strings for quantities and money and ISO dates in company time. Store large integer revisions as strings on the wire.
3. For online-only mutations, supply an Idempotency-Key and If-Match for an existing mutable document. Translate to the same scoped transaction policy. Exclude passwords, tokens and raw personal evidence from receipts. The bootstrap user has no tenant yet and needs a separate, identity-scoped idempotency key.
4. Return confirmed references and the contiguous change revision after commit. A successful transport can contain rejected or conflicted commands. Handle each separately. Do not mark the entire batch green on HTTP 200.
5. For an invoice, transfer, sale or multi-line posting update all linked documents, ledger legs, stock projections, scoped receipt, audit and invalidations in one transaction. Never split a single document across multiple requests to work around a size limit.
6. For evidence-only screens, encrypt the entry and files locally. On reconnection stage files, check authorization, surface changed values and require live confirmation. No auto-charge, loss or refund. For cached screens, display scope and cutoff. Never infer zero for a missing replica row.

| Result | Client action |
|---|---|
| applied | Store server result. Reconcile the projection once the matching revision is present |
| conflict | Show the precise field or quantity conflict. Block children. Mint a new command ID for corrected input |
| rejected | Preserve the original and explain repair. Do not loop retries |
| offline, 408, 429, 5xx | Retry unchanged ID with bounded jitter. Honor Retry-After and reconcile ambiguous outcomes |
| 401, 403 | Lock on access loss or pause writes for a plan restriction. Reauthorize the same user and device |
| 410, 426 | Refresh snapshot or migrate local schema. Do not erase the outbox |

For phase JSON samples, values beginning with $ are fixture substitutions. Use the day of the fixture in the company timezone. Complete conditional fields from the screen specification. An abridged business payload is a design example. Register each real command version in the shared schema package and test unknown field rejection.

## Posting and offline tests

- Start with a non-owner database login, two companies and two enrolled devices. Tenant RLS context must come from a verified session. Use one transaction-local setting and one checked-out connection. Test missing scope, foreign record IDs, revoked epochs and stale versions.
- Command IDs survive retries. Verify before insertion that no prior receipt exists under the tenant stream lock. Compare canonical payload hashes on replay. A different payload with an old ID must fail. Validate product and source versions, period, active scope, count freeze, available stock and serial status under the lock.
- Amounts and physical movements are independent. Payment or billing alone cannot alter physical stock. Emit one change set for each successful synchronized command. Draft changes that need replication also use the ordered stream.
- The browser only reports Saved on device after its local transaction completes. In the foreground, trigger sync on startup, focus, reconnect, timer and explicit retry. A browser may need reopening after closure. Serialize the full pump across tabs. Check outstanding receipts before applying a baseline to avoid counting acknowledged work twice.
- A cold-start offline test must cover the service worker and approved unlock method. The bundled module check covers the outbox only. Keep server and local store upgrades backward compatible while entries remain offline.

## One-image release checklist

1. Define pnpm workspace scripts for install with frozen lockfile, type checking, lint, migration tests, browser tests, build and migration. Require all checks in CI. Generate the offline asset manifest for the final build.
2. Build one non-root standalone Node image. Include workspace dependency traces, static assets, service worker and SQL runner. Inject runtime secrets through the platform secret store. Expose only the HTTPS application via a single proxy.
3. Run the image once in migration mode under a release lock with migration-only credentials. Apply additive changes. Never run destructive schema changes at each app startup.
4. Start the same image digest in application mode with least privilege. Use one process, private pooled PostgreSQL, health endpoints and gracefully drained leases. Set a pool size with room for migrations and monitoring.
5. Verify a real receipt, replay, cross-company rejection, offline reload, retry and sync on a canary account. Reconcile stock. Roll back to the previous compatible digest when a gate fails. Retain the pending queue and compatible schema.
6. Exercise restore in isolation. Rotate the stream generation after recovery, reconcile pending receipts and confirm the client cannot silently replay against an older book.

Detailed journal rules, SQL and upgrade constraints are in [the engineering guide](ENGINEERING.md).
