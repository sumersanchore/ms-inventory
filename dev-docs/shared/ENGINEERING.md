# Industrial Inventory SaaS — Full-stack development specification

**One named customer admin · One root package.json · One application deployment · PostgreSQL · Offline entry and automatic sync**

Version 2.0 | npm engineering handoff | India pilot | 78 screens in 10 phases

[Product requirements](PRODUCT.md) · [Ten integrated phases](../START-HERE.md)

## 1. What to build

A storekeeper can receive material, issue stock and record factory activity with the internet disconnected. They can close the device and reopen the installed app. The next time the app has a connection and a valid session, it submits saved entries automatically. The server accepts each command at most once, assigns an official number and returns the actual balance. A shortage or changed master becomes an actionable exception. **Never label a local save as a confirmed stock posting.**

Use the offline modes in the integrated phase files. Temporary offline entries can be completed and submitted locally. The authoritative stock book, legal documents, access changes and billing stay online. Two devices can share the same owner identity through separate enrollments. There is no second customer seat.

**Engineering decisions in this guide.** Use an installable web app on trusted devices, one Node runtime, a single PostgreSQL database with tenant-scoped rows and a transactional sync stream. Design for a small industrial business now. Introduce additional infrastructure only when measured load requires it. Pricing and trial settings remain configurable. Validate GST and statutory numbering with the business before enabling live invoices.

Use [the root npm contract](NPM-ARCHITECTURE.md) for the complete script template, release commands and existing project recovery. Run `npm i`, `npm run dev`, `npm run build` and `npm start` from the repository root. The full [master prompt](../MASTER-PROMPT.md) is the primary execution instruction.

**Contents**

1. Scope and decisions
2. Runtime and single npm package
3. Screens, commands and ownership
4. Offline UX and conflict resolution
5. Sync and API contract
6. Inventory and financial invariants
7. Data model and extension map
8. Security and device lifecycle
9. Deployment, recovery and scaling
10. Delivery plan and AI development prompt
11. Tests and release gates
12. SQL migration, 38 tables
13. SQL reference command
14. Browser outbox module
15. Verification and references

## 2. Runtime and single npm package

```text
Phone / desktop • installable PWA
  static shell  | IndexedDB read model | encrypted outbox
                         │ HTTPS / one origin
┌────────────────────────┴───────────────────────────────────┐
│ One OCI image • one Node process • one public port          │
│ Next.js admin /app   staff /staff   Route Handlers /api/v1 │
│ auth → contracts → domain handlers → SQL transaction       │
│ same process runs a bounded job poller and health checks   │
└───────────────────────┬────────────────────────────────────┘
                        │ private TLS connection pool
             PostgreSQL 17+ • backups and WAL
             Private object storage for attachments if used
```

Ship one release for the customer admin, internal console, API and job code. Keep PostgreSQL on persistent managed storage outside the disposable application image. The browser never connects to it directly. The database and optional private file storage are infrastructure dependencies. For a single-server pilot, one Compose project can start the app and a separate persistent database service. Never expose the database port publicly.

| Concern | Choice | Reason |
|---|---|---|
| Source | Root package.json, npm, strict TypeScript, package-lock.json | Shared types and one build |
| Web and API | Supported Next.js App Router, Node runtime, React, Tailwind | One authenticated origin, no separate backend deployment |
| Database | PostgreSQL 17+, pg pool, parameterized SQL, versioned SQL migrations | Database constraints and predictable transactional control |
| Validation | Zod discriminated commands, generated OpenAPI, decimal.js | A single contract for client, tests and server |
| Offline | Service worker, Cache Storage, IndexedDB, Web Locks | Keep static assets separate from private data |
| Tests | Vitest, disposable real PostgreSQL, Playwright | Exercise conflicts, browser restart and tenant boundaries |
| Jobs | PostgreSQL job table, bounded same-process runner | Avoid separate queue services for a one-admin workload |

Pin supported runtime and framework versions in the lockfile and container digest. Use Node 24 LTS as an initial target if supported by the pinned release. Build a long-running service. Serverless request lifetimes and scale-to-zero would interrupt the poller.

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

**Dependency rules.** UI imports contracts, client-safe domain functions and offline storage. Keep pg, provider keys and secret material in server-only modules. HTTP routes authenticate, authorize, validate, call a handler and translate its result. Domain logic does not import Next.js or write SQL. All stock writes pass through one posting service. One pool client per transaction. Do not spread transactional calls across pool.query invocations. Server-rendered pages may call read services directly.

**Keep the shell genuinely usable offline.** Render critical forms as client components with a bundled route map and local selectors. Build a versioned asset manifest including lazy chunks for supported offline routes, fonts, scanner fallback and a generic static /offline page. For disconnected navigation, serve this page and resolve the requested path locally. Avoid dependencies on live server component fetches for those screens. Do not cache a signed-in HTML document, API response, staff screen or generated invoice in Cache Storage. Use a static asset allowlist and network-only behavior for everything else. Test cold launch with the network disabled.

## 3. Traceability across the ten existing phases

The table maps all 78 unique screens. The screen-specific offline mode takes precedence over the phase summary. Command names describe the versioned union to implement. Each posting handler owns its ledger effects. Reuse the same handlers for normal online saves and replay.

| Phase | IDs | Main implementation | Offline contract |
|---|---|---|---|
| 01 | A01–A06 | Register, verify, set up company, checklist, dashboard, quick entry | Enrollment online. Cached home and quick actions offline |
| 02 | M01–M12 | Items, rates, variants, taxonomy, fields, units, locations, parties, prices, employees, import, opening | Cache references. Queue provisional items and contacts. Approve imports and opening online |
| 03 | I01–I10 | Explorer, ledger, receipts, issues, transfers, adjustments, counts, trace, reorder, labels | Read cached slices. Queue receipts, consumption and transfer legs. Capture count observations. Confirm variance and recall online |
| 04 | P01–P06 | Order, GRN, inspection, bill, return, credit | Queue orders, receipt, inspection and return against cached references. Review bills and credits online |
| 05 | S01–S08 | Quote, order, shortage, pack, dispatch, invoice, return, credit | Capture orders, packing, proposed dispatch and return. Official reservation and invoice require a server result |
| 06 | F01–F03 | Payments, refunds, expenses, statements | Capture expense or payment evidence locally. Confirm settlement, refund and allocation online |
| 07 | W01–W06 | Recipe, order, issue, consume, output, close | Queue material and output events against a pinned, released job. Activate recipes, allocate final cost and close online |
| 08 | J01–J03, T01–T04 | Vendor custody, receipts, settlement, tool register, checkout, return, maintenance | Queue custody changes. Confirm losses, charges, final closure and retirement online |
| 09 | R01–R06 | Report centre, valuation, demand, margin, factory, exceptions | Show dated cached results and scope. Generate complete reports online |
| 10 | C01–C09, O01–O05 | Alerts, rules, tax, templates, preferences, security, subscription, audit, support, internal platform | Cache safe preferences only. Account, staff, billing, export and support operations online |

Correct test references when importing the earlier PRD. Replenishment is I09, stock ledger I02 and employees M10. Use M09 for price lists. I08 is traceability. Inspection logic can be shared across P03 and S07 while preserving each document's origin.

**First end-to-end implementation.** A06 → I03 other receipt → I01 balance → I04 consumable issue → I02 ledger. Build this slice before all other workflows. A supplier purchase must use P02. The reference SQL deliberately supports only the two non-trade quick commands. Build GRN, sales and production through typed multi-line handlers with the additional invariants below.

## 4. Offline experience

### 4.1 Setup and daily use

1. Sign in online and choose **Enable offline entry on this device**. Explain the data scope, browser clearing risk and owner responsibility. Reject shared device mode. Enroll a device, register the worker, request persistent storage, run capability and space checks, download a scoped snapshot and verify a read-back.
2. Show **Ready offline · Main warehouse · Updated 10:42** only when both shell and snapshot are complete. Display coverage for missing locations, lots and order histories. An unknown quantity must say “Not downloaded”.
3. On Save, validate local structure and precision. Create an immutable command ID and client document UUID with crypto.randomUUID(). Persist the encrypted payload before displaying success. Render projected effects from the durable queue. Use a local reference like TEMP-A7F2-018. Print only clearly marked provisional slips where legally allowed.
4. On reconnect, app open, focus, successful health check and scheduled retry, run the pump. After a successful post, show the official number and reconciled quantities. Treat navigator.onLine as a hint. Background Sync is optional. Closed browsers may require reopening. Explain this on the status screen.
5. Surface a permanent queue icon in the header and a **Sync centre** under More. Release the owner from waiting after a durable save. Warn before sign-out, storage reset or device change if entries remain.

```text
Main factory     Offline · 3 pending       Last confirmed 10:42
MS-RB-001        Confirmed 100 kg          Reserved 20 kg
                 Pending issue 15 kg       Projected available 65 kg
[Scan next item]                            [Save on device]

Sync centre      Pending 2    Needs review 1    Confirmed 12
TEMP-A7F2-018    Issue 15 kg     Server has 8 kg available
[Compare] [Change quantity] [Discard with reason] [Sync now]
```

**Four figures on stock screens.** Confirmed on-hand, reserved, pending changes and projected available. Keep held, off-site and in-transit balances separate. Include a pending receipt in a local projection only with a visible dependency. If the owner uses 5 kg from a pending receipt, queue the issue behind that receipt. Exclude conflicted and blocked movements from spendable suggestions. Never issue a serialized item twice on one device.

**Local state machine**

| State | Meaning | Action |
|---|---|---|
| Draft | Mutable and local, no stock effect | Continue, delete, submit |
| Pending | Durable immutable command | Auto-send when due and dependencies applied |
| Sending | In-flight indicator, durable row stays pending | Retry same ID after crash or lost response |
| Waiting | Parent incomplete or conflicted | Show blocking reference and resolve parent first |
| Applied, awaiting refresh | Server acknowledged a revision | Keep provisional overlay until replica catches up |
| Confirmed | Local cursor covers the result | Link to official document and remove overlay once |
| Conflict or rejected | Server declined it | Show current values, preserve history, create corrected command with new ID |
| Paused | Session, billing, upgrade or device check failed | Explain recovery and preserve encrypted entries |

Do not discard an ambiguous request after a timeout. First query its receipt or replay the exact same body. Cancel an unsubmitted entry locally only if it is definitely unsent and has no unresolved children. An applied entry requires the normal linked return or reversal. For physical actions already performed, record a discrepancy, block dependent work and reconcile with a count or approved corrective event. Never silently replace the recorded quantity with what the database permits.

### 4.2 Device storage

| Store | Index and retention | Purpose |
|---|---|---|
| vault metadata | opaque vault ID | Wrapped key, scope, unlock policy, build and schema versions |
| replica | entity type plus stable ID | Current catalog, selected balances, rules, active jobs, open lines and lookup references |
| outbox | monotonic local sequence, unique command ID | Encrypted immutable envelopes, retry metadata and sealed replies |
| drafts | local UUID and last edit | Autosave before leaving a form. Reconcile submitted command IDs on startup |
| attachments | local UUID, digest and upload state | Encrypted blobs, resumable upload with quota check |
| sync state | generation, cursor, snapshot ID, active replica slot | Atomic checkpoint and snapshot swap |
| local audit | command ID and local timestamps | Diagnostics without storing plaintext business values |

Keep each vault isolated by company, actor, device and access epoch. Store quantities and money as decimal strings. Client-generated entity IDs survive offline creation. Temporary human-readable numbers never act as foreign keys. Use keyed lookup tokens or build indexes in unlocked memory for sensitive fields. Cache minimal required stock, not the entire business database. Reserve space for two snapshots plus pending entries. If quota is exhausted, retain existing entries and visibly fail the new save. Never show success before IndexedDB transaction completion.

## 5. Sync and API contract

### 5.1 HTTP surface

Use same-origin HTTPS, authenticated secure cookies, CSRF defenses on mutations and a registered device. Resolve company and actor from server-side session context. Validate device ownership for every operation. Enforce per-company request size, command count and actor rate limits. Example initial budget is 25 commands per batch, 256 KiB of JSON and 100 document lines per command. Large imports use online staging jobs.

| Method and route under /api/v1 | Result |
|---|---|
| POST /devices | Enroll after fresh authentication. Return device ID, epoch, approved scope, offline lease |
| GET /sync/hello | Server UTC time, generation, head, retention floor, supported versions, write and session status |
| POST /sync/snapshots | Create consistent scoped baseline, snapshot ID, base revision and manifest |
| GET /sync/snapshots/{id}/parts/{n} | Authenticated numbered page and digest. Expire incomplete snapshots |
| POST /sync/push | Ordered array of immutable commands. One SQL transaction per command. Echo ID and status for each |
| GET /sync/receipts/{id} | Previously committed outcome for authorized user. A missing reply does not prove an in-flight command failed |
| GET /sync/pull?generation=...&after=41&limit=100 | Ordered revisions, replacements, tombstones and next cursor for scope |
| GET /items, /stock, /documents/{id}, /reports/{name} | Online paginated reads, allowlisted filters, stable tie-breakers |
| POST /uploads, /uploads/{id}/complete | Stage private file, verify size, digest and scan status. Link only accepted objects |
| POST /devices/{id}/revoke | Reauthenticate and invalidate server access. Audit and purge on next contact |
| POST /billing/webhook | Separate verified provider endpoint with duplicate event guard and state reconciliation |

Example HTTP request body for POST /sync/push. This sample uses the quick SQL adapter. Load IDs and dates from the current company.

```json
{
  "deviceId": "5bbbdc03-2cdf-4b4b-809e-66a609537110",
  "generation": "ad980d21-f3bc-493a-9c64-082cf1234653",
  "commands": [{
    "id": "1515efd7-cb6f-4177-819f-bba280d4a41a",
    "type": "quick.v1",
    "dependsOn": [],
    "data": {
      "action": "consume",
      "itemId": "a22a4579-82aa-47b7-85f6-3840a66048fd",
      "locationId": "0e7b33de-99cf-4068-b571-baaea3a5d473",
      "quantity": "15.000",
      "unitCost": null,
      "businessDate": "2026-04-15",
      "reason": "Workshop consumables",
      "expectedItemVersion": "7"
    }
  }]
}
```

```json
{
  "results": [{
    "id": "1515efd7-cb6f-4177-819f-bba280d4a41a",
    "status": "conflict",
    "code": "INSUFFICIENT_AVAILABLE",
    "available": "8.000000"
  }]
}
```

The sample handler maps session actor, verified device, command ID, action, item, location, quantity, cost, date, reason and item version to inv.quick_v1 in that order. Reject extra data fields and dependencies in the standalone quick adapter. For general commands include typed payload, expected versions, dependency IDs, evidence references and source line IDs in the server-generated normalized hash. Persist captured device time separately as evidence. Apply generation validation before accepting new work, even if a client skips hello. An applied response includes documentId, number and rev as a string. Wrap the SQL result with the command ID in the API.

### 5.2 Posting sequence

1. Authorize and validate at the server. Use a single checked-out pg client. Start READ COMMITTED. Set transaction-local tenant using parameterized `SELECT set_config('app.company_id',$1,true)`. Never interpolate an identifier from a request. On failure roll back before returning the connection.
2. Lock company and device in a consistent order. Check owner, account status, epoch and device revocation. For company configuration edits take the required stronger lock at the outset. Lock the tenant's stream row FOR UPDATE for every synchronized write. Check generation under that lock. Locking serializes one company's writes while unrelated companies continue.
3. Fetch (company_id, command_id) after taking the lock. Derive a stable hash on the server. Exact replay returns the prior result. Changed payload under an existing ID returns ID_REUSED. Keep approved receipts through the full offline horizon and preserve permanent dedupe keys for financial and stock actions. Never regenerate the ID during a network retry.
4. Verify subscription, source state, dependency receipts, catalog versions, periods, conversions, count locks, serial uniqueness, expiry, remaining allocations and availability. Lock source lines and balance rows in stable key order. Use only server values for stock, cost, rights, tax and final numbers.
5. Business conflict creates a terminal receipt with actionable details and zero stock effect. Validation or network failures before a durable outcome return a distinct error. Only issue an acknowledgement after COMMIT. Failed dependencies stay pending. Never split one multi-line posting or Sell now into independent transactions.
6. On success allocate official numbers using doc_counter inside the transaction. Increase stream.head once. Write receipt, change header, documents, journal legs, costs, reservations, balances, audit, sync invalidations and necessary jobs atomically. Never send email or call a provider while holding these locks.
7. Commit and return. On deadlock or serialization failure retry the whole transaction with the same ID and bounded jitter. The API must not grant client-chosen SQL access. Keep the same actor and device context across all retries.

### 5.3 Pull, retry and crash recovery

**Baseline.** Use REPEATABLE READ, READ ONLY to read stream generation, head H and scoped business rows in the same snapshot. For large baselines, stream to a short-lived immutable private artifact, finish the transaction and then serve resumable chunks. Never paginate changing live results under an old H. Verify manifest, write an inactive local slot and atomically flip the slot pointer and cursor. Keep pending data outside both slots.

**Incremental pull.** sync_payload contains invalidation keys. In a consistent read transaction take head H, collect revisions after the supplied cursor through a bounded page ending at R and return full current replacements for affected keys, including explicit deletes and records leaving scope. These replacements may already reflect changes through H. Tag them with readHead H and apply only if newer than the per-record watermark. Advance the contiguous cursor to R, never directly to H unless every intervening revision is covered. Include empty revisions for invisible changes. Suppress overlays already covered by the relevant row's watermark. For a coherent display, stage pages until caught up and briefly suspend new edits during the final swap. A stricter alternative for high churn is immutable per-revision images.

**Avoid double display.** Resolve all ambiguous sent IDs before rebasing pending overlays. If a response is lost and the server has applied a command, check receipts for unresolved IDs as part of snapshot or pull at the same read horizon. Mark the row applied before recomputing the overlay. A confirmed applied revision below the current baseline must not subtract stock a second time. Store replica rows, tombstones, receipt state and cursor in one local transaction. Keep acknowledgements referenced by pending children. Purge receipts only after children are terminal and the new cursor is durable.

**Reconnect loop.** Acquire a per-vault Web Lock for the whole pump, with a separate lock name from the sample drain mutex. Authenticate → hello → reconcile or rebootstrap → drain due commands in dependency order → pull again → update badge. Schedule the next due wakeup and a periodic foreground check. Broadcast changes to other tabs. If Web Locks are missing, use a transactional IndexedDB lease with owner, expiry, heartbeat and fencing token, or disable submission on that browser. Server idempotency remains mandatory.

**Retention.** Pilot proposal is a 30-day offline lease subject to business approval, a 90-day rolling pull window and permanent movement dedupe IDs subject to lawful retention. Advance floor_rev and delete expired sync_payload rows in one maintenance transaction. Never remove movement or change_set for this cleanup. Cursor below floor, scope change or generation mismatch requires a fresh snapshot, preserving the local outbox. After database restore, rotate generation, freeze automatic replay and reconcile missing receipts against backups and physical activity before resuming.

| Condition | Policy |
|---|---|
| Network failure, 408, 429, 5xx | Same ID, exponential full jitter with a 5-minute cap, honor Retry-After, show count and next retry |
| 401 or expired MFA | Pause, reauthenticate the same owner, then resume |
| 403, revoked epoch, read-only plan | Lock or pause as appropriate. No submission as another owner. Provide authorized recovery |
| 409 stale version or shortage | Show expected and current values, hold children, resolve with new ID and linked reason |
| 410 expired cursor, 426 incompatible schema | Preserve commands, refresh app or snapshot, migrate safely, revalidate |
| 422 invalid data | Field-specific rejection. Keep original locally for repair |
| Payload too large | Split transport batches at command boundaries. Never split a single stock document |
| Duplicate SKU or supplier slip | Show matching entity. Explicitly link or correct it and rebuild dependent commands |
| Count snapshot changed | Compare current movements with cutoff, require recount or reasoned adjustment |
| Serial now out, expired lot, job closed | Prevent silent substitution. Offer valid alternatives or supervisor review by the owner |
| Billing or staff change | Online only, reauthenticate and audit. Do not let cached permissions override server policy |

## 6. Inventory and financial invariants

**One inventory journal.** A physical event appends one or more movement legs with signed base quantity and signed value. balance and item_cost are projections maintained in the same transaction and rebuildable from the journal. Reservations are separate commitments. Never update on-hand through a generic PATCH endpoint. Store IDs for cross-document links, human numbers for display and immutable pricing, address, conversion and tax snapshots for history.

| Operation | Effect | Prevent |
|---|---|---|
| Opening or gain | Positive base quantity and independently verified cost | Import replay and duplicate openings |
| PO → GRN → inspection | Order has zero movement. GRN enters hold or sellable. Passing moves hold to sellable. Rejected remains held until returned or disposed | Receiving more than authorized or counting accepted material twice |
| Purchase bill and supplier return | Bill creates AP only. Physical return reduces the specified bucket. Credit settles AP separately | Rebilling the same accepted quantity |
| Quote → order → packing | Reserve sellable stock up to available. Leave shortage open. Packing retains reservation | Moving stock on quote or pick |
| Dispatch → invoice | Release corresponding reservation and issue stock once. Invoice creates AR only. Direct sale executes both as one command | Double deduction and overselling another order's reservation |
| Sales return → credit | Match original serial and unreturned amount. Restore to hold at original dispatch cost. Release or write off after inspection. Match credit separately | Duplicate return, credit plus replacement without approval |
| Transfer | Origin −qty, transit +qty. Each arrival reduces transit and adds destination. Keep shortages open | Increasing total company ownership or creating negative transit |
| Consumption or adjustment | Remove only unreserved stock at moving average. Require purpose and evidence for adjustments | Silent balance edits and adjustment over reserved units |
| Work order | Issue to job custody. Consume into WIP. Allocate WIP plus charges less scrap value to finished goods | Counting issued material in raw stock and WIP simultaneously |
| Job work | Outward moves into vendor custody. Reconcile input equivalents, unused, loss and scrap with returned output | Adding quantities expressed in different units |
| Tool | One serialized key moves between store, employee, maintenance and retirement | Two live holders, issue during repair |
| Direct supply | Track supplier delivery proof, invoice and bill through linked lines. No own-warehouse movement | Fake GRN or dispatch |
| Settlement | Apply same-party debit and credit amounts. Refund only unused credit. Reverse by linked compensating allocations | Creating stock from payments or treating advances as revenue |

### Numerical rules

- Use exact decimal arithmetic. API numbers crossing JavaScript precision boundaries are strings, including bigint revisions. Compare revisions with BigInt. Reject non-finite values and overprecision before SQL type coercion. Money totals are INR paise, costs and quantities use six decimals internally, conversion factors up to nine. Restrict entry precision to unit.places. Keep aggregate values within column limits.
- Fixed conversion is entered quantity × snapshotted factor. Variable weight requires actual measured base quantity and original package count. One serial consumes one whole unit. Stock service validates item tracking against stock_key.mode, forbids stock movements for services and enforces at most one owned unit across all locations for a serial. Block issue on recalled or expired lots. Apply earliest eligible expiry as a suggestion.
- Available = sellable quantity − active reservations. Fulfilling order X can use available plus its own allocation. Reversing a reservation releases only its remaining balance. Available calculations exclude blocked keys and count-locked locations.
- Moving weighted average = company carrying value ÷ owned base units. For an external receipt add quantity × unit cost. For an issue remove round(carrying × issued / owned, 6). On the last unit take the exact residual. Internal transfers net to zero. Value stock by company item average at the report cutoff. Keep separate lot and serial traceability. Internal leg values alone do not produce average-valued warehouse reports.
- Hold locations for unaccepted goods must be classified consistently. Pilot convention counts physically received, company-owned goods on hold in valuation. Use a separate non-owned register for consigned or supplier-owned goods. Do not treat every held vendor delivery as a purchase liability.
- Store effective business date, device capture timestamp, authoritative posting timestamp and revision separately. Use server order for valuation. Block future and locked periods. For late offline entries preserve their original date as evidence and show a late-entry flag. Define whether an as-of view uses posting cutoff or business date on every report. Do not silently reorder historical costing.
- Financial roles are AR debit, customer credit, AP credit and supplier credit debit. Record payments as opposite-side open amounts and allocate against invoices or bills in a single locked transaction. Overpayments remain advances. Enforce matching party, correct sides, eligible totals, same currency, original allocation when voiding and no double reversal. This is an operational subledger. A statutory general ledger needs separate design and reconciliation.
- Posted lines and snapshots are immutable. Reverse with a new document and compensating movements based on original lines. On dependencies, explain which downstream records must be addressed first. The full-document reverses_id constraint allows one linked reversal. Use returns or explicit adjustment lines for partial corrections. Preserve an audit trail.

### Reconciliation jobs

Run nightly and after restores. Any unexplained variance alerts the owner and platform team. Freeze affected postings until investigated. Never silently patch the book.

```sql
-- Run inside a tenant-scoped transaction. Zero rows expected.
WITH ledger AS (
  SELECT company_id,key_id,location_id,sum(delta) AS qty
  FROM inv.movement GROUP BY 1,2,3
), reserved AS (
  SELECT company_id,key_id,location_id,sum(qty) AS qty
  FROM inv.reservation GROUP BY 1,2,3
)
SELECT b.key_id,b.location_id,b.qty,b.reserved,
       coalesce(l.qty,0) AS journal_qty,coalesce(r.qty,0) AS allocated
FROM inv.balance b
LEFT JOIN ledger l USING(company_id,key_id,location_id)
LEFT JOIN reserved r USING(company_id,key_id,location_id)
WHERE b.qty<>coalesce(l.qty,0) OR b.reserved<>coalesce(r.qty,0);

WITH ledger AS (
  SELECT company_id,item_id,sum(delta) AS owned,sum(value_delta) AS carrying
  FROM inv.movement GROUP BY 1,2
)
SELECT company_id,item_id FROM inv.item_cost c
FULL JOIN ledger l USING(company_id,item_id)
WHERE coalesce(c.owned,0)<>coalesce(l.owned,0)
   OR coalesce(c.carrying,0)<>coalesce(l.carrying,0);
```

## 7. Data model and extension map

### 7.1 Keep the database small in concept

One company has a single owner reference. Each physical item has one key for ordinary stock, one per lot or one per serial. A key can have quantities in multiple locations. A bin, transit position or vendor custody position is a location. A posted document can have many lines. Upstream and downstream lines form a quantity-linked graph. One successful synchronized command owns a revision and may create many documents and movement legs.

```mermaid
erDiagram
  PRINCIPAL ||--o{ COMPANY : owns
  COMPANY ||--o{ DEVICE : enrolls
  COMPANY ||--|| STREAM : orders
  DEVICE ||--o{ COMMAND_RECEIPT : submits
  COMMAND_RECEIPT ||--o| CHANGE_SET : applies
  CHANGE_SET ||--o| SYNC_PAYLOAD : publishes
  CHANGE_SET ||--o{ MOVEMENT : orders
  COMMAND_RECEIPT ||--o{ DOCUMENT : creates
  DOCUMENT ||--o{ DOC_LINE : contains
  DOC_LINE ||--o{ LINE_LINK : supplies
  DOC_LINE ||--o{ MOVEMENT : explains
  ITEM ||--o{ STOCK_KEY : identifies
  STOCK_KEY ||--o{ BALANCE : holds
  LOCATION ||--o{ BALANCE : separates
  BALANCE ||--o{ RESERVATION : reserves
  DOCUMENT ||--o| OPEN_AMOUNT : bills
```

| Area | Tables in the executable migration | Ownership and access patterns |
|---|---|---|
| Identity and sync | principal, company, stream, device, command_receipt, change_set, sync_payload, audit_event, job | Owner checks, dedupe, monotonic per-company cursor, audit, delayed work |
| Masters | unit, item, item_unit, barcode, party, employee, warehouse, location | Unique tenant keys, inactive history and base conversion |
| Inventory | stock_key, item_cost, balance, reservation, movement | Grain is item + tracking key + location. Journal is the source of truth |
| Documents | doc_counter, document, doc_line, line_link | Typed shared document headers, line allocation and fiscal sequences |
| Finance | open_amount, allocation | Per-party obligations and settlement history |
| Industrial | recipe, ingredient, production_run, wip_entry, processing_return, asset, checkout | Revisions, material transformations, external custody and serialized tools |
| Service | subscription, payment_event, file_ref | Entitlements, verified provider events, private attachments |

**Bootstrap transaction.** Verify the external identity and create a private principal. Allocate company UUID and set the authorized transaction context. Insert company, stream and subscription together, then defaults, warehouse and sellable location. Register the approved device. Item creation adds a zero item_cost row and one empty-code stock_key for untracked physical items. For tracked items create a key on receipt after validation. Service items are never stocked. Seed the first snapshot only after commit. Prevent two active owners using the sole non-null company.owner_id. Future multi-user membership can be additive without rewriting history.

**Tenant integrity.** Every company-owned foreign key uses company_id alongside the target ID. Global identity references intentionally use a separate directory. Every new tenant table needs its own RLS policy, grants and cross-company tests. The migration loop handles only tables that exist when it runs. Expose customer data only through authorized services. The SQL does not independently enforce every relation between a business type, a status and the permitted command.

**Recommended document vocabulary.** Reserve kinds for opening, other_in, consume, transfer_out, transfer_in, adjustment, count, purchase_order, grn, inspection, purchase_bill, purchase_return, vendor_credit, quote, sales_order, package, dispatch, invoice, sales_return, credit_note, payment, refund, expense, work_order, issue, material_return, consumption, output, scrap, job_out, job_in, tool_out, tool_in and service. Maintain a checked command registry mapping kind → legal states → required typed fields → posting handler → reversal handler. Use state for lifecycle, derived fulfillment for quantities and allocations for payment status. Keep independent statuses separate.

### 7.2 Follow-on migrations

Sections 12–14 form a tested reference foundation. Complete the following migrations alongside the matching screens before claiming feature parity. Avoid unused generic tables. Fields before parentheses below are suggested relation names. Add company_id, scoped primary keys, scoped foreign keys, audit and version columns to all customer entities.

| When | Add | Important constraint |
|---|---|---|
| Identity | auth session linkage, offline_lease(device_id,epoch,expires_at), owner_transfer(from_actor,to_actor,expires_at,consumed_at) | Single-use tokens, only one pending transfer, revoke old epoch |
| M01–M10 | category(parent_id,name), brand(name), variant_group, attribute_def(type,unit,allowed), item profile, party_address, price_tier(item_id,unit_id,party_id,min_qty,valid_range,rate), reorder_rule(item_id,warehouse_id,trigger,target) | Unique variant signature, no category cycles, no overlapping same-priority price tiers, target above trigger |
| M11–M12 | import_batch(file_digest,idempotency_key,state), import_row(batch_id,row_no,error,result_id) | Unique import key and row number, staged preview and explicit duplicate policy |
| I05–I10 | count_session, count_scope(location_id,session_id,released_at), count_line(key_id,cutoff,observed), lot_recall, label_template | One active count freeze per location. Missing count differs from zero. Link quick handlers to this lock check |
| Purchases and sales | inspection_split, shipment, package_line, order_terms, tax_code_version, tax_line, external_supply, invoice_series | Nonnegative splits, sum of linked fulfillment within eligible amount, tax snapshots and official number uniqueness |
| Finance | payment_detail(mode,bank_ref,party_id), expense_category, cost_link(source_doc,run_id,amount), reconcile_case | No double allocation or capitalizing the same service charge twice |
| W, J, T | run_material(run_id,line_id,role), genealogy(input_line,output_line,quantity), job_terms, tool_service(asset_key,doc_id,result) | Lock activated recipes, forbid cycles, conserve equivalent units and enforce service blocks |
| C and R | company_settings, notification_rule, notification_delivery, saved_report, export_job, retention_hold | Deduplicate each alert episode, expire signed downloads, protect legal holds |
| O | Separate control schema for staff identities, roles, offer, ticket, support_grant(scope,expires_at,revoked_at), staff_audit | Isolate staff credentials, deny tenant browsing by default, verify explicit consent per request |
| Sync at scale | snapshot_manifest, upload_session, durable projection checkpoints, per-device diagnostics | Expire temporary artifacts, preserve receipts and unresolved commands |

JSONB is appropriate for historical document display snapshots, validated type-specific optional attributes, audit diffs and transport payloads. Keep quantities, money, ownership, keys, timeline, settlement and eligibility in typed columns. Never store a complete mutable company inventory as a JSON blob.

## 8. Security and device lifecycle

- The application login is not the database owner, a superuser or a BYPASSRLS role. Use a separate migration owner. Revoke public schema creation rights where necessary. Only the trusted identity broker reads the global principal directory. Never expose a database credential to the PWA. Tenant settings are defense in depth under trusted server code. They cannot authenticate a caller with arbitrary SQL privileges.
- Use least privilege per handler. For the invoker example, grant schema usage, function execution including inv.tenant, only required SELECT/INSERT rights and UPDATE on necessary projection rows. PostgreSQL locking reads require suitable update privileges. Isolate that role inside the server. Prohibit TRUNCATE, mutation of journals, free-form client queries and DDL. Harden write access with narrowly scoped procedures and a non-owner, non-bypass executor if required. Audit every role and test with the actual deployment grants.
- Check account status, company membership, device, write eligibility, subscription and module flags on every request. Staff must use separate MFA-backed sessions and audited, scoped access. Never cache staff records offline. Protect cookie-based mutations with origin and CSRF checks. Use HTTPS, secure HttpOnly cookies, CSP, output encoding, dependency review and no unsafe evaluation.
- Generate a random vault data key using platform cryptography. Wrap it using a reviewed device-bound unlock method such as supported WebAuthn PRF plus an approved key-wrapping library. Keep decrypted keys only in unlocked memory. Avoid plaintext cache backups, raw keys in browser storage and short unsalted PIN-derived keys. If secure unlock cannot be provisioned, require online unlock and clearly limit offline cold start on that device. Pilot only on supported devices.
- Bound offline use with a signed device lease, scope and expiry. Use idle lock, fresh online verification after suspicious clock rollback and a short policy for sensitive deployments. Revocation cannot instantly erase a disconnected device. Warn owners that browser clearing, device failure and loss of the unlock key can destroy unsynced work. Server backups cannot recover it. Define a managed recovery and encrypted pending-export procedure before rollout.
- On logout, offer Sync first, Lock device or an explicit destructive wipe after confirming outstanding entries. Access after ownership transfer requires a controlled review of the old owner's unsynced entries. Never replay them silently under the new owner.
- Isolate file storage by tenant. Use opaque object keys, expiring signed URLs, strict MIME and size checks, server-side malware scanning and encrypted transport. Keep file bytes out of normal sync payloads. If a document requires evidence, block posting until upload succeeds. Retain local files until acknowledgement.
- Redact cookies, tokens, names, addresses, tax IDs and payloads from operational logs. Record correlation ID, tenant pseudonym, device pseudonym, command type, result, elapsed time and retry count. Verify webhooks against the provider's official library and raw body. Persist event identity before applying billing changes and reconcile out-of-order callbacks against provider state.

## 9. Single deployment and long-term operation

### Release procedure

1. Implement root scripts `lint`, `typecheck`, `test`, `test:db`, `test:e2e`, `build` and `db:migrate`. These are target commands for the future repo. Run fresh install and lockfile verification. Generate the worker asset manifest after the client build.
2. Produce one immutable multi-stage image with standard Next.js output for `npm start`, runtime dependencies, static assets, public worker, migrations and runner. Run as a non-root user. Bind the app to port 3000 behind an HTTPS proxy. Use the same image digest for a single pre-release migration invocation and the app start. No separate frontend deploy or API process.
3. Provide runtime secrets through the deployment secret store. Examples include DATABASE_URL, SESSION_SECRET, AUTH_ISSUER, AUTH_CLIENT_SECRET, BILLING_WEBHOOK_SECRET and storage credentials. Supply MIGRATION_DATABASE_URL only to the migration step. Keep public config limited to non-secret origin, build ID and display settings.
4. Apply backward-compatible SQL under a migration lock. Verify checksum and release metadata. Create new fields → deploy dual-read code → backfill in small batches → switch writers → verify → retire old fields only after the offline compatibility window. Keep readers for current and previous command versions through the supported lease. Never edit a released migration.
5. Start the Node process. Register the bounded job loop once in Node instrumentation behind runtime and environment guards. The loop is replaceable, survives restarts via durable rows and can run safely in more than one replica. Use a tenant-aware scheduler supplied by the trusted control plane. Never disable RLS just to search for jobs.
6. Run liveness without the DB and readiness against the pool, release schema and essential dependencies. Check a canary tenant, PWA upgrade, duplicate posting and sync before opening general access. Drain HTTP work and stop new leases on SIGTERM. Roll back the app image on errors while keeping compatible additive migrations.
7. Keep the previous offline shell available during update. Defer activation during a pending local write. Notify users before reloading, drain or preserve queued envelopes and migrate the local schema transactionally. Never automatically clear site data to repair a sync failure.

### Operations budget

| Signal | Proposed pilot target | When breached |
|---|---|---|
| Search at 10,000 SKUs | p95 under 1 s on stable network | Check tenant-prefixed indexes, cache scope, pagination |
| Online posting | p95 under 2 s | Inspect lock wait, statement time and job leakage |
| Offline Save | p95 under 300 ms on approved devices, excluding file copies | Check IDB latency, storage and encryption costs |
| Reconnect with 20 simple entries | Aim for 30 s after stable authenticated connectivity | Review RTT, batches, throttles and conflicts |
| Unexplained stock or cross-company discrepancies | Zero | Stop affected writes, preserve evidence, reconcile |
| Recovery | Proposed RPO 15 min, RTO 4 h for committed server data | Continuous WAL archive, daily base backup, quarterly isolated recovery test |

Review database CPU, pool queue time, oldest due job, per-tenant stream lock time, replay conflicts, stale devices, failed reconciliation, sync payload growth, archival lag and cache upgrade failures. Initial pool budget per process is at most floor((server connection limit − administrative reserve − other workloads) / maximum app replicas). Start small and benchmark. Use statement and lock timeouts, keyset pagination and bounded imports.

For jobs, claim a few due rows with FOR UPDATE SKIP LOCKED, set lease token and expiration, commit, then perform the external operation. Acknowledge only if the token still matches. Retry expired claims with external idempotency keys, bounded backoff and a dead-letter review screen. Use an outbox job in the posting transaction for notifications. Provider success followed by a crash must not duplicate a charge.

**Growth path.** Keep one deployable while adding UI modules. Scale identical app replicas behind one origin when measured. For heavy reports introduce incremental summaries then read replicas with clearly labelled lag. Keep sync, posting and read-after-write on the primary. Measure before partitioning movement tables. Preserve composite uniqueness and foreign keys during migration. If one company outgrows its serialized stream, redesign the ordered change feed before introducing concurrent writers. A naive sequence allocated before commit can skip slow transactions. Add multiple seats later through membership and permissions, retaining actor and owner history. Defer microservices, a message broker, and per-customer databases until operational evidence justifies them.

## 10. Development sequence and master prompt

| Milestone | Deliverable | Exit check |
|---|---|---|
| 0 | Single npm package, CI, image, migrations, test company, route guards | One fresh checkout can start UI and API together. Wrong tenant sees no rows |
| 1 | A, M and inventory vertical slice with offline shell | Device enrollment, catalog, opening, receipt, issue, restart, conflict and reconciliation |
| 2 | I, P and S | Transfers, count freeze, tracked stock, partial deliveries, returns, atomic dispatch and invoice |
| 3 | F and financial review | Correct balances, partial payments, reversals, tax snapshots and refund limits |
| 4 | W, J and T | Trace a raw lot to finished output, reconcile vendor custody, prevent duplicate checkout |
| 5 | R, C and O | Reports match journal, account transfer, billing callbacks, audited support and recovery |
| 6 | Pilot cutover | Rehearse migration, cold offline start, two-device conflict and rollback with real hardware |

Security, basic entitlement enforcement, telemetry and backup start in milestone 0. The customer-facing management screens follow later. Enable only tested modules. Use the ten phases in this package as the screen-by-screen build sequence. Milestones are capability checkpoints.

### Paste this prompt into the development agent with this file and the ten screen files

```text
You are the lead engineer for a one-admin industrial inventory SaaS.
Read this guide and the ten phase files. Inspect existing code and tests before editing.
Treat this guide as authoritative for offline behavior, PostgreSQL and deployment.
Keep screen IDs and business workflows from the product requirements.

Use one root package.json and one package-lock.json. Use npm i and npm run build.
Ship the customer app, internal
staff console, /api/v1 backend and durable job runner in one Node image.
Use PostgreSQL for canonical state and IndexedDB for encrypted pending commands.
No second frontend or API deployment. No direct client database access.

Implement by milestone. Begin with one usable vertical slice, following the ten numbered phase files. Keep migrations
versioned and additive. Read all SQL blocks before applying any. The sample quick
command covers one untracked consumable only. Extend through typed handlers.
Do not enable unsupported workflows or mutate posted records.

For every command supply a schema, authorization rule, idempotency contract,
transaction boundaries, affected rows, sync keys, conflict UX and tests.
For every screen supply keyboard, touch, loading, empty, invalid, offline,
pending, blocked and confirmed states. Reuse the existing visual system.
Keep forms fast. Never require a second operator to approve a routine entry.

Verify each milestone with real PostgreSQL and two browser contexts.
Disconnect while submitting, crash after server commit before acknowledgement,
reload offline, race for the last unit, change the active company and rotate
the local schema with pending entries. Reconcile ledger and projections.
Do not mark stub integrations, mocked network results or untested paths complete.

Return the changed file tree, setup scripts, migrations, routes, screen coverage,
actual test output, operational checks, remaining gaps and rollback procedure.
Preserve working behavior while moving to the next milestone.
```

## 11. Acceptance tests and release gates

| Test | Steps | Required result |
|---|---|---|
| X01 | Import 100 rods at 14.8 kg and ₹60/kg. Repeat batch | 1,480 kg, ₹88,800 once |
| X02 | Order 100, receive 60, approve 55, return 5, receive 45 | 100 accepted. At ₹10 before tax and ₹600 payment, ₹400 due |
| X03 | Reserve 10 of 12, dispatch 6, invoice, release the rest | 6 on hand, 4 reserved then zero, final 6 available |
| X04 | Order 8 against 5. Receive 3 and allocate | Exactly 8 dispatched. Direct supply route leaves warehouse unchanged |
| X05 | From 6 dispatched, return 2, release 1 and scrap 1 | Net sellable gain 1. Refuse a subsequent return of 5 |
| X06 | Transfer 20, receive 18 then 2, count 19 | Transit 2 then zero. Loss 1 only after confirmed adjustment |
| X07 | Issue 12 kg at ₹60, return 2, consume 10, add ₹100, recover ₹20 | Two outputs cost ₹340 each. WIP zero, scrap ₹20 |
| X08 | Send 500 kg, process 450, scrap 30, lose 10 | Close blocked until last 10 returns |
| X09 | Issue a drill twice, return damaged, repair, pass | Second issue blocked. Available only after pass |
| X10 | Trial expiry and renewal failure, repeated provider success | Read-only protection, one entitlement change on verified success |
| D01 | Enable offline, disconnect, save 10 entries, force-close, start offline | Same entries and correct local projection, no live network required |
| D02 | Cut the network just after COMMIT and replay | One receipt, one number, one movement set, one applied effect |
| D03 | Two devices issue the same final unit | One applied, one reviewable conflict, no negative balances |
| D04 | Child issue depends on rejected receipt | Child blocked through restart. Resolve parent explicitly |
| D05 | Close account access while pending, reconnect | No unauthorized posting or cross-owner data visibility |
| D06 | Fill browser quota or deny persistent storage | No false success. Existing queue preserved. Clear recovery options |
| D07 | Force expired cursor, schema upgrade and snapshot interruption | Resume or replace snapshot without deleting pending commands |
| D08 | Reuse ID with mutated quantity, attempt cross-tenant IDs | Reject both and retain original result |
| D09 | Two tabs press Sync, then kill the leader | Another tab retries without duplicate posting |
| D10 | Lost acknowledgement followed by pull containing same movement | Projection reflects it once, including after reload |
| D11 | Roll back a transaction after updating ledger and cursor | No partial stock, revision, number or audit result |
| D12 | Restore backup and reconnect a previously newer client | Mismatched generation blocks silent replay until reconciliation |

**Go live only after** an independent restore, negative tenant tests on every tenant entity, full journal reconciliation, trial import totals signed off by the owner, offline hardware and storage tests, reviewed tax output, reviewed role grants, and a demonstrated recovery path for unsynced work. Record owners and evidence for failed or deferred checks.

## 12. PostgreSQL migration — 001_core.sql

For a new project only, place this SQL at `src/database/migrations/001_core.sql`. Run once in a fresh PostgreSQL 17+ database as the migration owner. It creates the inv schema and supplies no public application grants. Use a disposable database first. The table set is a starting migration for core storage. Follow-on migrations, authorization and workflow handlers in sections 7 and 8 are required.


```sql
BEGIN;
CREATE SCHEMA inv;
SET LOCAL search_path = inv, pg_catalog;

-- The global identity directory is private to the authentication service.
CREATE TABLE principal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_subject text NOT NULL UNIQUE, disabled_at timestamptz
);
CREATE TABLE company (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES principal,
  legal_name text NOT NULL, timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  currency char(3) NOT NULL DEFAULT 'INR',
  lock_through date, access_epoch bigint NOT NULL DEFAULT 1,
  write_enabled boolean NOT NULL DEFAULT true,
  version bigint NOT NULL DEFAULT 1
);
CREATE TABLE stream (
  company_id uuid PRIMARY KEY REFERENCES company,
  head bigint NOT NULL DEFAULT 0, floor_rev bigint NOT NULL DEFAULT 0,
  generation uuid NOT NULL DEFAULT gen_random_uuid(),
  CHECK (head >= floor_rev AND floor_rev >= 0)
);
CREATE TABLE device (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES principal, epoch bigint NOT NULL,
  label text NOT NULL, enrolled_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz, PRIMARY KEY(company_id,id)
);
CREATE TABLE command_receipt (
  company_id uuid REFERENCES company, id uuid,
  device_id uuid NOT NULL, actor_id uuid NOT NULL REFERENCES principal,
  payload_hash text NOT NULL, kind text NOT NULL,
  outcome text NOT NULL CHECK(outcome IN ('applied','conflict','rejected')),
  result jsonb NOT NULL, received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(company_id,id), FOREIGN KEY(company_id,device_id) REFERENCES device
);
CREATE TABLE change_set (
  company_id uuid REFERENCES company, rev bigint,
  command_id uuid NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(company_id,rev), UNIQUE(company_id,command_id),
  FOREIGN KEY(company_id,command_id) REFERENCES command_receipt
);
CREATE TABLE audit_event (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES principal, command_id uuid,
  action text NOT NULL, subject text NOT NULL, reason text, diff jsonb,
  at_time timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(company_id,id),
  FOREIGN KEY(company_id,command_id) REFERENCES command_receipt
);
CREATE TABLE job (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  kind text NOT NULL, dedupe_key text NOT NULL, args jsonb NOT NULL,
  due_at timestamptz NOT NULL DEFAULT now(), lease_until timestamptz,
  lease_token uuid, attempts int NOT NULL DEFAULT 0, done_at timestamptz,
  last_error_code text, PRIMARY KEY(company_id,id), UNIQUE(company_id,kind,dedupe_key)
);
CREATE INDEX job_ready ON job(company_id,due_at) WHERE done_at IS NULL;

CREATE TABLE unit (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  symbol text NOT NULL, places smallint NOT NULL CHECK(places BETWEEN 0 AND 6),
  PRIMARY KEY(company_id,id), UNIQUE(company_id,symbol)
);
CREATE TABLE item (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  sku text NOT NULL CHECK(btrim(sku)<>''), name text NOT NULL, kind text NOT NULL,
  base_unit_id uuid NOT NULL, tracking text NOT NULL DEFAULT 'none'
    CHECK(tracking IN ('none','lot','serial')),
  specs jsonb NOT NULL DEFAULT '{}', version bigint NOT NULL DEFAULT 1,
  archived_at timestamptz, PRIMARY KEY(company_id,id),
  FOREIGN KEY(company_id,base_unit_id) REFERENCES unit
);
CREATE UNIQUE INDEX sku_ci ON item(company_id,lower(btrim(sku)));
CREATE TABLE item_unit (
  company_id uuid, item_id uuid, unit_id uuid,
  measured boolean NOT NULL, factor numeric(24,9),
  PRIMARY KEY(company_id,item_id,unit_id),
  FOREIGN KEY(company_id,item_id) REFERENCES item,
  FOREIGN KEY(company_id,unit_id) REFERENCES unit,
  CHECK((measured AND factor IS NULL) OR
    (NOT measured AND factor IS NOT NULL AND factor>0 AND factor<'Infinity'))
);
CREATE TABLE barcode (
  company_id uuid, code text, item_id uuid NOT NULL, unit_id uuid NOT NULL,
  PRIMARY KEY(company_id,code), FOREIGN KEY(company_id,item_id) REFERENCES item,
  FOREIGN KEY(company_id,unit_id) REFERENCES unit
);
CREATE TABLE party (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  name text NOT NULL, customer boolean NOT NULL, supplier boolean NOT NULL,
  gstin text, credit_days int CHECK(credit_days>=0), version bigint NOT NULL DEFAULT 1,
  archived_at timestamptz, PRIMARY KEY(company_id,id), CHECK(customer OR supplier)
);
CREATE TABLE employee (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  code text NOT NULL, name text NOT NULL, department text, inactive_at timestamptz,
  PRIMARY KEY(company_id,id), UNIQUE(company_id,code)
);
CREATE TABLE warehouse (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  code text NOT NULL, name text NOT NULL, archived_at timestamptz,
  PRIMARY KEY(company_id,id), UNIQUE(company_id,code)
);
-- A sellable bin and its inspection hold are separate locations.
CREATE TABLE location (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  code text NOT NULL, bucket text NOT NULL CHECK(bucket IN
    ('sellable','hold','transit','vendor','employee','job','maintenance','scrap')),
  warehouse_id uuid, party_id uuid, employee_id uuid,
  PRIMARY KEY(company_id,id), UNIQUE(company_id,code),
  FOREIGN KEY(company_id,warehouse_id) REFERENCES warehouse,
  FOREIGN KEY(company_id,party_id) REFERENCES party,
  FOREIGN KEY(company_id,employee_id) REFERENCES employee,
  CHECK(bucket NOT IN ('sellable','hold') OR warehouse_id IS NOT NULL),
  CHECK(bucket<>'vendor' OR party_id IS NOT NULL),
  CHECK(bucket<>'employee' OR employee_id IS NOT NULL)
);
CREATE TABLE stock_key (
  company_id uuid, id uuid DEFAULT gen_random_uuid(), item_id uuid NOT NULL,
  mode text NOT NULL CHECK(mode IN ('none','lot','serial')), code text NOT NULL,
  expires_on date, blocked boolean NOT NULL DEFAULT false,
  PRIMARY KEY(company_id,id), UNIQUE(company_id,item_id,code),
  UNIQUE(company_id,item_id,id),
  FOREIGN KEY(company_id,item_id) REFERENCES item,
  CHECK((mode='none' AND code='') OR (mode<>'none' AND btrim(code)<>''))
);
CREATE TABLE item_cost (
  company_id uuid, item_id uuid, owned numeric(24,6) NOT NULL DEFAULT 0,
  carrying numeric(30,6) NOT NULL DEFAULT 0,
  PRIMARY KEY(company_id,item_id), FOREIGN KEY(company_id,item_id) REFERENCES item,
  CHECK(owned>=0 AND owned<'Infinity' AND carrying>=0 AND carrying<'Infinity'),
  CHECK(owned>0 OR carrying=0)
);
CREATE TABLE balance (
  company_id uuid, key_id uuid, location_id uuid,
  qty numeric(24,6) NOT NULL DEFAULT 0, reserved numeric(24,6) NOT NULL DEFAULT 0,
  version bigint NOT NULL DEFAULT 0, PRIMARY KEY(company_id,key_id,location_id),
  FOREIGN KEY(company_id,key_id) REFERENCES stock_key,
  FOREIGN KEY(company_id,location_id) REFERENCES location,
  CHECK(qty<'Infinity' AND reserved>=0 AND reserved<=qty)
);
CREATE INDEX by_location ON balance(company_id,location_id,key_id) WHERE qty>0;
CREATE TABLE doc_counter (
  company_id uuid REFERENCES company, series text, fiscal_start int,
  last_no bigint NOT NULL CHECK(last_no>0), PRIMARY KEY(company_id,series,fiscal_start)
);
CREATE TABLE document (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  kind text NOT NULL, state text NOT NULL CHECK(state IN
   ('draft','confirmed','partial','posted','closed','cancelled','reversed')),
  number text, business_date date NOT NULL, party_id uuid, external_ref text,
  source_cmd uuid, reverses_id uuid, version bigint NOT NULL DEFAULT 1,
  snapshot jsonb NOT NULL DEFAULT '{}', posted_at timestamptz,
  PRIMARY KEY(company_id,id), UNIQUE(company_id,number), UNIQUE(company_id,reverses_id),
  FOREIGN KEY(company_id,party_id) REFERENCES party,
  FOREIGN KEY(company_id,source_cmd) REFERENCES command_receipt,
  FOREIGN KEY(company_id,reverses_id) REFERENCES document,
  CHECK(reverses_id IS DISTINCT FROM id),
  CHECK(state NOT IN ('posted','reversed') OR (posted_at IS NOT NULL AND number IS NOT NULL))
);
CREATE INDEX doc_register ON document(company_id,kind,business_date DESC,id);
CREATE UNIQUE INDEX supplier_ref ON document(company_id,party_id,kind,lower(btrim(external_ref)))
 WHERE kind IN ('purchase_bill','grn') AND external_ref IS NOT NULL AND state<>'cancelled';
CREATE TABLE doc_line (
  company_id uuid, id uuid DEFAULT gen_random_uuid(), doc_id uuid NOT NULL,
  pos int NOT NULL CHECK(pos>0), item_id uuid NOT NULL, unit_id uuid NOT NULL,
  entered numeric(24,6) NOT NULL, base_qty numeric(24,6) NOT NULL,
  factor numeric(24,9), rate numeric(24,6), net numeric(24,2), tax numeric(24,2),
  detail jsonb NOT NULL DEFAULT '{}',
  PRIMARY KEY(company_id,id), UNIQUE(company_id,doc_id,pos), UNIQUE(company_id,id,item_id),
  FOREIGN KEY(company_id,doc_id) REFERENCES document,
  FOREIGN KEY(company_id,item_id) REFERENCES item,
  FOREIGN KEY(company_id,unit_id) REFERENCES unit,
  CHECK(entered>0 AND entered<'Infinity' AND base_qty>0 AND base_qty<'Infinity')
);
CREATE TABLE line_link (
  company_id uuid, from_line uuid, to_line uuid, relation text,
  applied_qty numeric(24,6) NOT NULL CHECK(applied_qty>0 AND applied_qty<'Infinity'),
  PRIMARY KEY(company_id,from_line,to_line,relation),
  FOREIGN KEY(company_id,from_line) REFERENCES doc_line,
  FOREIGN KEY(company_id,to_line) REFERENCES doc_line, CHECK(from_line<>to_line)
);
CREATE INDEX link_back ON line_link(company_id,to_line);
CREATE TABLE reservation (
  company_id uuid, line_id uuid, item_id uuid NOT NULL, key_id uuid, location_id uuid,
  qty numeric(24,6) NOT NULL CHECK(qty>0 AND qty<'Infinity'),
  PRIMARY KEY(company_id,line_id,key_id,location_id),
  FOREIGN KEY(company_id,line_id,item_id) REFERENCES doc_line(company_id,id,item_id),
  FOREIGN KEY(company_id,item_id,key_id) REFERENCES stock_key(company_id,item_id,id),
  FOREIGN KEY(company_id,key_id,location_id) REFERENCES balance
);
CREATE TABLE movement (
  company_id uuid, rev bigint, leg int CHECK(leg>0),
  line_id uuid NOT NULL, item_id uuid NOT NULL, key_id uuid NOT NULL, location_id uuid NOT NULL,
  delta numeric(24,6) NOT NULL, value_delta numeric(30,6) NOT NULL,
  PRIMARY KEY(company_id,rev,leg),
  FOREIGN KEY(company_id,rev) REFERENCES change_set DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY(company_id,line_id,item_id) REFERENCES doc_line(company_id,id,item_id),
  FOREIGN KEY(company_id,item_id,key_id) REFERENCES stock_key(company_id,item_id,id),
  FOREIGN KEY(company_id,key_id,location_id) REFERENCES balance,
  CHECK(delta<>0 AND abs(delta)<'Infinity' AND abs(value_delta)<'Infinity')
);
CREATE INDEX stock_history ON movement(company_id,item_id,rev,leg);
CREATE INDEX line_history ON movement(company_id,line_id);
-- Keep immutable change headers. Prune only the sync payload via a separate store below.
CREATE TABLE sync_payload (
  company_id uuid, rev bigint, changes jsonb NOT NULL CHECK(jsonb_typeof(changes)='array'),
  PRIMARY KEY(company_id,rev), FOREIGN KEY(company_id,rev) REFERENCES change_set
);

-- A positive original amount, with direction defined by side.
CREATE TABLE open_amount (
  company_id uuid, doc_id uuid, party_id uuid NOT NULL,
  side text NOT NULL CHECK(side IN ('AR','AP','customer_credit','supplier_credit')),
  amount numeric(22,2) NOT NULL CHECK(amount>0 AND amount<'Infinity'), due_on date,
  PRIMARY KEY(company_id,doc_id), UNIQUE(company_id,doc_id,party_id),
  FOREIGN KEY(company_id,doc_id) REFERENCES document,
  FOREIGN KEY(company_id,party_id) REFERENCES party
);
CREATE TABLE allocation (
  company_id uuid, id uuid DEFAULT gen_random_uuid(), party_id uuid NOT NULL,
  debit_doc uuid NOT NULL, credit_doc uuid NOT NULL, settlement_doc uuid NOT NULL,
  amount numeric(22,2) NOT NULL CHECK(amount>0 AND amount<'Infinity'),
  voids uuid, PRIMARY KEY(company_id,id), UNIQUE(company_id,voids),
  FOREIGN KEY(company_id,debit_doc,party_id) REFERENCES open_amount(company_id,doc_id,party_id),
  FOREIGN KEY(company_id,credit_doc,party_id) REFERENCES open_amount(company_id,doc_id,party_id),
  FOREIGN KEY(company_id,settlement_doc) REFERENCES document,
  FOREIGN KEY(company_id,voids) REFERENCES allocation, CHECK(debit_doc<>credit_doc)
);
CREATE INDEX alloc_debit ON allocation(company_id,debit_doc);
CREATE INDEX alloc_credit ON allocation(company_id,credit_doc);
CREATE TABLE recipe (
  company_id uuid, id uuid DEFAULT gen_random_uuid(), output_item uuid NOT NULL,
  revision int NOT NULL, yield_qty numeric(24,6) NOT NULL CHECK(yield_qty>0),
  activated_at timestamptz, retired_at timestamptz, PRIMARY KEY(company_id,id),
  UNIQUE(company_id,output_item,revision),
  FOREIGN KEY(company_id,output_item) REFERENCES item
);
CREATE UNIQUE INDEX live_recipe ON recipe(company_id,output_item)
  WHERE activated_at IS NOT NULL AND retired_at IS NULL;
CREATE TABLE ingredient (
  company_id uuid, recipe_id uuid, item_id uuid, qty numeric(24,6) NOT NULL CHECK(qty>0),
  PRIMARY KEY(company_id,recipe_id,item_id),
  FOREIGN KEY(company_id,recipe_id) REFERENCES recipe,
  FOREIGN KEY(company_id,item_id) REFERENCES item
);
CREATE TABLE production_run (
  company_id uuid, id uuid DEFAULT gen_random_uuid(), order_doc uuid NOT NULL,
  recipe_id uuid NOT NULL, run_no int NOT NULL, closed_at timestamptz,
  PRIMARY KEY(company_id,id), UNIQUE(company_id,order_doc,run_no),
  FOREIGN KEY(company_id,order_doc) REFERENCES document,
  FOREIGN KEY(company_id,recipe_id) REFERENCES recipe
);
CREATE TABLE wip_entry (
  company_id uuid, run_id uuid, doc_id uuid, kind text, delta numeric(30,6) NOT NULL,
  PRIMARY KEY(company_id,run_id,doc_id,kind),
  FOREIGN KEY(company_id,run_id) REFERENCES production_run,
  FOREIGN KEY(company_id,doc_id) REFERENCES document
);
CREATE TABLE processing_return (
  company_id uuid, outward_line uuid, inward_doc uuid,
  processed_eq numeric(24,6) NOT NULL, unused numeric(24,6) NOT NULL,
  scrap numeric(24,6) NOT NULL, loss numeric(24,6) NOT NULL,
  PRIMARY KEY(company_id,outward_line,inward_doc),
  FOREIGN KEY(company_id,outward_line) REFERENCES doc_line,
  FOREIGN KEY(company_id,inward_doc) REFERENCES document,
  CHECK(least(processed_eq,unused,scrap,loss)>=0)
);
CREATE TABLE asset (
  company_id uuid, key_id uuid, tag text NOT NULL, next_service date, retired_at timestamptz,
  PRIMARY KEY(company_id,key_id), UNIQUE(company_id,tag),
  FOREIGN KEY(company_id,key_id) REFERENCES stock_key
);
CREATE TABLE checkout (
  company_id uuid, issue_doc uuid, key_id uuid, employee_id uuid NOT NULL,
  due_on date NOT NULL, return_doc uuid, PRIMARY KEY(company_id,issue_doc,key_id),
  FOREIGN KEY(company_id,issue_doc) REFERENCES document,
  FOREIGN KEY(company_id,return_doc) REFERENCES document,
  FOREIGN KEY(company_id,key_id) REFERENCES asset,
  FOREIGN KEY(company_id,employee_id) REFERENCES employee
);
CREATE UNIQUE INDEX one_checkout ON checkout(company_id,key_id) WHERE return_doc IS NULL;
CREATE TABLE subscription (
  company_id uuid PRIMARY KEY REFERENCES company, provider_ref text UNIQUE,
  state text NOT NULL, paid_until timestamptz, grace_until timestamptz,
  limits jsonb NOT NULL, version bigint NOT NULL DEFAULT 1
);
CREATE TABLE payment_event (
  company_id uuid REFERENCES company, provider text, event_id text,
  received_at timestamptz NOT NULL DEFAULT now(), status text NOT NULL,
  PRIMARY KEY(company_id,provider,event_id), UNIQUE(provider,event_id)
);
CREATE TABLE file_ref (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(), doc_id uuid,
  object_key text NOT NULL, mime text NOT NULL, size_bytes bigint NOT NULL CHECK(size_bytes>=0),
  digest text NOT NULL, scan_status text NOT NULL, PRIMARY KEY(company_id,id),
  UNIQUE(company_id,object_key), FOREIGN KEY(company_id,doc_id) REFERENCES document
);

-- Treat tenant context as server-provided. No role or application grants by default.
CREATE FUNCTION tenant() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.company_id',true),'')::uuid $$;
ALTER TABLE company ENABLE ROW LEVEL SECURITY;
ALTER TABLE company FORCE ROW LEVEL SECURITY;
CREATE POLICY company_scope ON company USING(id=inv.tenant()) WITH CHECK(id=inv.tenant());
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT table_name FROM information_schema.columns
    WHERE table_schema='inv' AND column_name='company_id'
  LOOP
    EXECUTE format('ALTER TABLE inv.%I ENABLE ROW LEVEL SECURITY',t.table_name);
    EXECUTE format('ALTER TABLE inv.%I FORCE ROW LEVEL SECURITY',t.table_name);
    EXECUTE format('CREATE POLICY scope ON inv.%I USING(company_id=inv.tenant()) WITH CHECK(company_id=inv.tenant())',t.table_name);
  END LOOP;
END $$;
CREATE FUNCTION refuse_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'append-only relation %',TG_TABLE_NAME; END $$;
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['movement','change_set','command_receipt','audit_event','wip_entry','allocation']
  LOOP
    EXECUTE format('CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON inv.%I
                    FOR EACH ROW EXECUTE FUNCTION inv.refuse_mutation()',tbl);
  END LOOP;
END $$;
REVOKE ALL ON SCHEMA inv FROM PUBLIC;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA inv FROM PUBLIC;
COMMIT;
```

## 13. PostgreSQL reference handler — 002_quick.sql

Apply after section 12. The function is SECURITY INVOKER. It shows a single-line non-trade receipt or consumable issue with authenticated server context, duplicate protection, shortage handling, per-company ordering and a transactionally consistent ledger. Input includes a purpose in reason. Add typed department or employee references before full I04 rollout. This sample does not implement unit conversion, tracked items, count locks, approvals, full subscription rules or generation checks. The trusted adapter must enforce the relevant outer checks in the same transaction and refuse unsupported use. Record any future header or line fields affecting meaning in the payload hash. Do not accept client-generated hashes.


```sql
-- Narrow demonstration of I03 and consumable I04. One base-unit line.
-- Run in a READ COMMITTED transaction using trusted server identity.
CREATE FUNCTION inv.quick_v1(
  actor uuid, dev uuid, cmd uuid, action text, item uuid, loc uuid,
  q numeric, price numeric, day date, reason text, expected_item bigint
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER
SET search_path=pg_catalog,inv AS $$
DECLARE
  co uuid := inv.tenant(); org company%ROWTYPE; prev command_receipt%ROWTYPE;
  k uuid; u uuid; places_n int; have numeric; held numeric; old_q numeric; old_v numeric;
  h text; rev_n bigint; fy int; d uuid:=gen_random_uuid(); l uuid:=gen_random_uuid();
  signed_q numeric; signed_v numeric; n bigint; num text; res jsonb; problem text;
BEGIN
  SELECT * INTO org FROM company WHERE id=co AND owner_id=actor FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'access denied' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM device WHERE company_id=co AND id=dev AND actor_id=actor
    AND epoch=org.access_epoch AND revoked_at IS NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'device denied' USING ERRCODE='42501'; END IF;
  -- The common lock also orders all writes to this company's cursor.
  PERFORM 1 FROM stream WHERE company_id=co FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'stream missing'; END IF;
  h:=encode(sha256(convert_to(jsonb_build_array('quick.v1',dev,actor,action,item,loc,
    trim_scale(q),trim_scale(price),day-date '2000-01-01',reason,expected_item)::text,'UTF8')),'hex');
  SELECT * INTO prev FROM command_receipt WHERE company_id=co AND id=cmd;
  IF FOUND THEN
    IF prev.payload_hash<>h THEN RAISE EXCEPTION 'ID_REUSED' USING ERRCODE='22023'; END IF;
    RETURN prev.result;
  END IF;
  IF NOT org.write_enabled THEN RAISE EXCEPTION 'read only' USING ERRCODE='42501'; END IF;
  IF cmd IS NULL OR action IS NULL OR action NOT IN ('other_in','consume')
    OR q IS NULL OR q<=0 OR q>=1e15 OR q<>round(q,6) OR day IS NULL
    OR NOT isfinite(day) OR nullif(btrim(reason),'') IS NULL OR length(reason)>500
    OR (action='consume' AND price IS NOT NULL)
    OR (action='other_in' AND (price IS NULL OR price<0 OR price>=1e9 OR price<>round(price,6)))
    THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  SELECT sk.id,i.base_unit_id,un.places INTO k,u,places_n
    FROM item i JOIN stock_key sk ON (sk.company_id,sk.item_id)=(i.company_id,i.id)
    JOIN unit un ON (un.company_id,un.id)=(i.company_id,i.base_unit_id)
    WHERE i.company_id=co AND i.id=quick_v1.item AND i.version=expected_item
      AND i.archived_at IS NULL AND i.kind='consumable' AND i.tracking='none'
      AND sk.mode='none' AND NOT sk.blocked;
  IF NOT FOUND THEN problem:='ITEM_CHANGED';
  ELSIF q<>round(q,places_n) THEN problem:='UNIT_PRECISION';
  ELSIF day<=org.lock_through OR day>(now() AT TIME ZONE org.timezone)::date
    THEN problem:='PERIOD_INVALID';
  ELSIF NOT EXISTS(SELECT 1 FROM location x JOIN warehouse w ON
      (w.company_id,w.id)=(x.company_id,x.warehouse_id)
      WHERE x.company_id=co AND x.id=loc AND x.bucket='sellable' AND w.archived_at IS NULL)
    THEN problem:='LOCATION_CHANGED';
  END IF;
  IF problem IS NULL THEN
    -- Provision item_cost with the item. No empty balance is required before first receipt.
    SELECT owned,carrying INTO STRICT old_q,old_v FROM item_cost
      WHERE company_id=co AND item_id=quick_v1.item FOR UPDATE;
    SELECT qty,reserved INTO have,held FROM balance
      WHERE company_id=co AND key_id=k AND location_id=loc FOR UPDATE;
    have:=coalesce(have,0); held:=coalesce(held,0);
    IF action='consume' AND have-held<q THEN problem:='INSUFFICIENT_AVAILABLE'; END IF;
  END IF;
  IF problem IS NOT NULL THEN
    res:=jsonb_build_object('status','conflict','code',problem,'available',(have-held)::text);
    INSERT INTO command_receipt(company_id,id,device_id,actor_id,payload_hash,kind,outcome,result)
      VALUES(co,cmd,dev,actor,h,action,'conflict',res);
    RETURN res;
  END IF;
  signed_q:=CASE WHEN action='consume' THEN -q ELSE q END;
  signed_v:=CASE WHEN action='other_in' THEN round(price*q,6)
                 WHEN q=old_q THEN -old_v ELSE -round(old_v*q/old_q,6) END;
  UPDATE stream SET head=head+1 WHERE company_id=co RETURNING head INTO rev_n;
  fy:=extract(year FROM day-interval '3 months')::int;
  INSERT INTO doc_counter VALUES(co,action,fy,1)
    ON CONFLICT(company_id,series,fiscal_start) DO UPDATE SET last_no=doc_counter.last_no+1
    RETURNING last_no INTO n;
  num:=upper(action)||'/'||fy||'/'||n;
  res:=jsonb_build_object('status','applied','documentId',d,'number',num,
                          'rev',rev_n::text,'onHand',(have+signed_q)::text);
  INSERT INTO command_receipt(company_id,id,device_id,actor_id,payload_hash,kind,outcome,result)
    VALUES(co,cmd,dev,actor,h,action,'applied',res);
  INSERT INTO change_set(company_id,rev,command_id) VALUES(co,rev_n,cmd);
  INSERT INTO document(company_id,id,kind,state,number,business_date,source_cmd,snapshot,posted_at)
    VALUES(co,d,action,'posted',num,day,cmd,jsonb_build_object('reason',reason),clock_timestamp());
  INSERT INTO doc_line(company_id,id,doc_id,pos,item_id,unit_id,entered,base_qty,factor,rate)
    VALUES(co,l,d,1,item,u,q,q,1,price);
  INSERT INTO balance(company_id,key_id,location_id,qty,version) VALUES(co,k,loc,have+signed_q,1)
    ON CONFLICT(company_id,key_id,location_id)
    DO UPDATE SET qty=excluded.qty,version=balance.version+1;
  UPDATE item_cost SET owned=owned+signed_q,carrying=carrying+signed_v
    WHERE company_id=co AND item_id=quick_v1.item;
  INSERT INTO movement(company_id,rev,leg,line_id,item_id,key_id,location_id,delta,value_delta)
    VALUES(co,rev_n,1,l,item,k,loc,signed_q,signed_v);
  INSERT INTO audit_event(company_id,actor_id,command_id,action,subject,reason)
    VALUES(co,actor,cmd,action,d::text,quick_v1.reason);
  INSERT INTO sync_payload VALUES(co,rev_n,jsonb_build_array(
    jsonb_build_object('type','document','id',d),
    jsonb_build_object('type','stock','itemId',item,'locationId',loc,'keyId',k),
    jsonb_build_object('type','cost','itemId',item)));
  RETURN res;
END $$;
REVOKE EXECUTE ON FUNCTION inv.quick_v1(uuid,uuid,uuid,text,uuid,uuid,numeric,numeric,date,text,bigint) FROM PUBLIC;
```

## 14. Browser outbox reference — offline.mjs

Copy to `src/offline/offline.mjs` or port to strict TypeScript. The example persists encrypted command bodies and replies, keeps visible queue metadata minimal and supports dependency checks and one drain at a time. Use a real enrolled device key. The calling app must provide secure unlock, command validation, server transport, snapshot and pull, retry timer, local drafts, migrations, lease enforcement and the browser fallback described earlier. The demo reads the small outbox into memory. Use bounded cursors and compact settled records once safe. Keep tombstones or an applied-ID index while children reference parents.

The send adapter receives one command and returns its individual result, including the matching id. Map 401, account suspension, unsupported versions and security failures to a paused error. Map definitive business conflicts and rejections to explicit results. Map temporary errors to retry. Bind the adapter to the correct registered device and current authenticated vault, never to a company supplied by form data.


```javascript
// Browser module. One opaque vault ID per (origin, company, actor, device, epoch).
// Supply an unlocked, non-extractable AES-GCM key; never put it in localStorage.
export async function openOutbox(vaultId, key) {
  const ns = 'industrial.v1.' + vaultId
  const enc = new TextEncoder(), dec = new TextDecoder()
  const db = await new Promise((resolve,reject)=>{
    const r = indexedDB.open(ns,1)
    r.onupgradeneeded = () => {
      const s = r.result.createObjectStore('outbox',{keyPath:'seq',autoIncrement:true})
      s.createIndex('command','id',{unique:true})
    }
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
    r.onblocked = () => reject(new Error('Close other tabs to upgrade'))
  })
  db.onversionchange = () => db.close()
  function run(mode, fn) {
    return new Promise((resolve,reject)=>{
      const t = db.transaction('outbox',mode,{durability:'strict'})
      t.onabort = () => reject(t.error || new Error('Write aborted'))
      const r = fn(t.objectStore('outbox'))
      t.oncomplete = () => resolve(r.result)
    })
  }
  async function seal(id,value) {
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const data = await crypto.subtle.encrypt({name:'AES-GCM',iv,
      additionalData:enc.encode(ns+'|'+id)},key,enc.encode(JSON.stringify(value)))
    return {iv,data}
  }
  async function read(id,blob) {
    const buf = await crypto.subtle.decrypt({name:'AES-GCM',iv:blob.iv,
      additionalData:enc.encode(ns+'|'+id)},key,blob.data)
    return JSON.parse(dec.decode(buf))
  }
  async function enqueue(cmd) {
    if (!cmd.id || !Array.isArray(cmd.dependsOn)) throw new Error('Invalid envelope')
    const body = await seal(cmd.id,cmd)
    const row = {id:cmd.id,body,state:'pending',tries:0,next:0}
    await run('readwrite',s=>s.add(row))
    return cmd.id
  }
  const list = () => run('readonly',s=>s.getAll())
  const put = row => run('readwrite',s=>s.put(row))
  // send resolves business results, throws with .pause=true for auth/upgrade.
  // Network, timeout, 429 and 5xx errors throw with optional retryAfterMs.
  async function drain(send) {
    if (!navigator.locks) throw new Error('Single-writer fallback required')
    return navigator.locks.request(ns+'.sync',{ifAvailable:true},async lock=>{
      if(!lock) return 'busy'
      const rows = await list()
      const applied = new Set(rows.filter(r=>r.state==='applied').map(r=>r.id))
      for (const row of rows) {
        if (row.state!=='pending' || row.next>Date.now()) continue
        const cmd = await read(row.id,row.body)
        if (cmd.id!==row.id) throw new Error('Envelope mismatch')
        if (cmd.dependsOn.some(id=>!applied.has(id))) continue
        let reply
        try {
          reply = await send(cmd)
        } catch(e) {
          if(e.pause) return 'paused'
          row.tries++
          const wait = Math.random()*Math.min(300000,1000*2**Math.min(row.tries,9))
          row.next = Date.now()+Math.max(1000,wait,e.retryAfterMs||0)
          await put(row)
          return 'retry'
        }
        if(reply.id!==cmd.id || !['applied','conflict','rejected'].includes(reply.status))
          throw new Error('Invalid server response')
        row.reply = await seal(row.id,reply)
        row.state = reply.status
        // A crash before this commit leaves pending. Reuse the same command ID.
        await put(row)
        if(row.state==='applied') applied.add(row.id)
      }
      return 'scanned'
    })
  }
  return {enqueue,drain,list,read,close:()=>db.close()}
}
```

## 15. Verification and references

### What was exercised while preparing this guide

- PostgreSQL 17.12, fresh local cluster. Loaded both SQL sections. Counted 38 tables with forced row security on all 37 company-scoped tables. The private principal directory has separate access control.
- Two independent database connections using a non-owner test role with broad test-only privileges. Replayed a successful receipt, rejected a changed payload, stale item version and excessive unit precision, raced two issues for the final unit, checked zero net journal quantity and value, checked rollback of a new revision, denied ledger editing, attempted foreign-tenant reads, writes and references, and denied a revoked device.
- Chromium on localhost with the browser module. Saved four sample encrypted commands while the browser context was offline. Reconnected and reloaded, unlocked with a test key, paused on a simulated authentication failure, resumed with a simulated transport, applied a parent and its child, flagged a conflict and left its dependent entry pending. A further drain did not resend acknowledged rows.
- These are isolated reference tests. Production deployment, actual HTTP integration, real device key recovery, service worker cold start, migration upgrades, live commerce flows and the full release matrix still require implementation and verification.

### Minimal repeatable SQL smoke test

Run this final block only in an isolated test database with a privileged fixture role after both migrations. It rolls back its fixtures. Run the multi-tenant suite separately under the real application role. Fixture UUIDs are generated at runtime.

```sql
BEGIN;
SET LOCAL search_path=inv,pg_catalog;
DO $$
DECLARE
  a uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); dev uuid:=gen_random_uuid();
  u uuid:=gen_random_uuid(); i uuid:=gen_random_uuid(); w uuid:=gen_random_uuid();
  k uuid:=gen_random_uuid(); loc uuid:=gen_random_uuid(); request_id uuid:=gen_random_uuid();
  r jsonb; replay jsonb; result2 jsonb; d date:=(now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  PERFORM set_config('app.company_id',c::text,true);
  INSERT INTO principal(id,auth_subject) VALUES(a,a::text);
  INSERT INTO company(id,owner_id,legal_name) VALUES(c,a,'Fixture');
  INSERT INTO stream(company_id) VALUES(c);
  INSERT INTO device(company_id,id,actor_id,epoch,label) VALUES(c,dev,a,1,'Fixture');
  INSERT INTO unit VALUES(c,u,'kg',3);
  INSERT INTO item(company_id,id,sku,name,kind,base_unit_id) VALUES(c,i,'OIL','Oil','consumable',u);
  INSERT INTO item_cost(company_id,item_id) VALUES(c,i);
  INSERT INTO stock_key(company_id,id,item_id,mode,code) VALUES(c,k,i,'none','');
  INSERT INTO warehouse(company_id,id,code,name) VALUES(c,w,'A','Main');
  INSERT INTO location(company_id,id,code,bucket,warehouse_id) VALUES(c,loc,'A1','sellable',w);
  r:=quick_v1(a,dev,request_id,'other_in',i,loc,1,60,d,'opening test',1);
  replay:=quick_v1(a,dev,request_id,'other_in',i,loc,1,60,d,'opening test',1);
  result2:=quick_v1(a,dev,gen_random_uuid(),'consume',i,loc,2,NULL,d,'workshop',1);
  IF r->>'status' IS DISTINCT FROM 'applied' OR r IS DISTINCT FROM replay
    OR result2->>'code' IS DISTINCT FROM 'INSUFFICIENT_AVAILABLE'
    OR (SELECT count(*) FROM movement WHERE company_id=c)<>1
    OR (SELECT head FROM stream WHERE company_id=c)<>1 THEN
    RAISE EXCEPTION 'Quick-entry smoke test failed';
  END IF;
END $$;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;
```

### Implementation references

- [PostgreSQL row security](https://www.postgresql.org/docs/17/ddl-rowsecurity.html)
- [Transaction isolation](https://www.postgresql.org/docs/17/transaction-iso.html) and [explicit locking](https://www.postgresql.org/docs/17/explicit-locking.html)
- [PostgreSQL point-in-time recovery](https://www.postgresql.org/docs/17/continuous-archiving.html)
- [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting)
- [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API), [storage persistence](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist), [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API) and [Background Sync support](https://developer.mozilla.org/en-US/docs/Web/API/Background_Synchronization_API)
