# Implementation contract

## Single release boundary

Use the [root npm contract](NPM-ARCHITECTURE.md). One Next.js project serves the customer UI, staff console, API and a bounded Node job loop. Put all dependencies and scripts in the root `package.json` and commit the root `package-lock.json`. Start the job loop once per eligible server process. Use durable leases so replicas cannot double-process the same job.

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

Keep module imports one-way. Browser imports UI, offline, contracts and client-safe domain functions. Routes call server services. Services use the database module. Never import pg, a provider secret or staff authorization decisions into browser code. Prefer one server-side command handler for both immediate online execution and later offline replay.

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

1. Run `npm ci` from the project root and use `npm run verify` with an isolated test database and browser. Require all checks in CI. Generate the offline asset manifest for the final build.
2. Build one non-root Node image for `npm start`. Include the Next.js build, runtime dependencies, static assets, service worker and SQL runner. Inject runtime secrets through the platform secret store. Expose only the HTTPS application via a single proxy.
3. Run the image once in migration mode under a release lock with migration-only credentials. Apply additive changes. Never run destructive schema changes at each app startup.
4. Start the same image digest in application mode with least privilege. Use one process, private pooled PostgreSQL, health endpoints and gracefully drained leases. Set a pool size with room for migrations and monitoring.
5. Verify a real receipt, replay, cross-company rejection, offline reload, retry and sync on a canary account. Reconcile stock. Roll back to the previous compatible digest when a gate fails. Retain the pending queue and compatible schema.
6. Exercise restore in isolation. Rotate the stream generation after recovery, reconcile pending receipts and confirm the client cannot silently replay against an older book.

Detailed journal rules, SQL and upgrade constraints are in [the engineering guide](ENGINEERING.md).
