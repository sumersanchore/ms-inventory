# API registry

A01 exposes `POST /api/v1/auth/verify/resend` for the signed-in, unverified owner. It accepts the session email and enforces a PostgreSQL cooldown. Hosted registration and resend use Resend when configured. The hosted signup response contains no session or verification code. The registration UI starts a normal password session before accepting the code. `POST /api/v1/auth/verify` replaces the verifying session token after successful verification.

The root app serves liveness and readiness, owner identity, onboarding and the existing versioned routes under `/api/v1`. The new `POST /stock/quick` shares the command service with sync push. Device enrollment requires consent and issues a scoped lease. Revocation disables that lease through `POST /devices/{id}/revoke`. Sync readers and writers scope receipts to the authenticated owner. Snapshot distribution and live staff MFA remain open.


## Phase 00 evidence - 20 December 2026

GET /api/v1/health checks process liveness. GET /api/v1/ready checks runtime configuration, PostgreSQL connectivity and migration checksums. Both probes returned HTTP 200 with the isolated runtime role. Missing settings produce readiness 503. All screen contracts remain planned. See the [handoff](handoffs/phase-00.md).


Screen operations are planned. Paths below are relative to `/api/v1`. The screen table lists primary operations, with command names sent through `POST /sync/push`. Shared reads and lifecycle actions may serve several screens. Capture ancillary endpoints, request and response schemas, errors, access tests and OpenAPI links as each phase lands.

## Shared transport

| Phase | Operation | Contract | Status |
|---|---|---|---|
| 01 | POST /devices · POST /devices/{id}/revoke | Fresh owner authentication, scoped lease or audited revocation | Not Started |
| 01 | GET /sync/hello | Clock, generation, floor, head, supported versions, authorization and write state | Not Started |
| 01 | POST /sync/snapshots · GET /sync/snapshots/{id}/parts/{n} | Scoped immutable manifest at revision H, digests and expiring resumable parts | Not Started |
| 01 | POST /sync/push | Ordered commands with independent transactions and outcomes | Not Started |
| 01 | GET /sync/receipts/{id} | Authorized replay lookup including ambiguous sends | Not Started |
| 01 | GET /sync/pull?generation=…&after=…&limit=… | Contiguous changes, replacements, tombstones and next cursor | Not Started |
| 02 | GET /items · GET /documents/{id} | Scoped search and linked history, paginate with stable tie-breaker | Not Started |
| 02 | POST /uploads · POST /uploads/{id}/complete | Private staging, size, type, digest and malware check before linking | Not Started |
| 09 | GET /reports/{name} | Allowlisted report and filters, scope and cutoff | Not Started |
| 10 | POST /billing/webhook | Verify raw signature, dedupe provider event, reconcile authoritative state | Not Started |

## Contract decisions

- Use Node Route Handlers and shared services. Rate-limit public identity routes and avoid account enumeration. Bootstrap setupId belongs to a verified identity. Other owner calls derive company and actor from session and validate device, epoch, plan and feature. Staff use separate MFA sessions, permissions and audit. Webhooks use provider verification.
- Enforce strict Zod version unions, reject unknown fields, transmit UUIDs, company-local ISO dates, decimal strings and bigint strings. Use query-bound opaque cursors. Start with 25 commands, 256 KiB JSON and 100 lines per command as provisional limits. Stage imports separately. Never split an atomic document.
- Online mutations use Idempotency-Key and If-Match for existing mutable resources. Protect cookie writes with origin and CSRF checks. Queue envelope carries deviceId, generation and commands with id, type, dependsOn and data. Validate versions and dependencies under lock. Use the same handler for connected and replayed commands.
- Echo command ID and applied, conflict or rejected per command even on HTTP 200. Return official references and revision only after commit. Return ID_REUSED for different content. Distinguish invalid input before receipt from a durable business result. Exclude secrets and raw evidence. Follow [retry rules](OFFLINE-SYNC-STATUS.md).
- A06 selects the target handler once. I03/I04 quick.v1 needs an adapter for echoed ID, wire decimals and full posting guards. P02 owns supplier receipts. A disconnected sale proposes S05 only and retains an invoice draft. S06 issues online against that dispatch. 
- Plan additional operations for email verification, recovery and session termination in 01, draft edits, linked reversals, count start/cancel, document timelines and proof downloads in their owning phases, export polling and cancellation in 09, then consent revocation and provider callbacks in 10. Finalize paths and permission tests before exposing each action.

## [Phase 01](../dev-docs/phases/01-Foundation-and-onboarding.md)

| ID | Primary route or command | Offline | Status |
|---|---|---|---|
| A01 | `POST /auth/register` | Online | Implemented |
| A02 | `POST /auth/session` | Online | Not Started |
| A03 | `POST /onboarding/company` | Online | Not Started |
| A04 | `PATCH /onboarding/checklist` | Online | Not Started |
| A05 | `GET /dashboard` | Cached | Not Started |
| A06 | `Dispatch by purpose` | Queue | Not Started |

## [Phase 02](../dev-docs/phases/02-Item-masters-and-migration.md)

| ID | Primary route or command | Offline | Status |
|---|---|---|---|
| M01 | `item.create.v1` | Queue | Not Started |
| M02 | `PUT /items/{id}/rates` | Online | Not Started |
| M03 | `POST /variants` | Online | Not Started |
| M04 | `PUT /catalog/nodes/{id}` | Online | Not Started |
| M05 | `PUT /categories/{id}/fields` | Online | Not Started |
| M06 | `PUT /items/{id}/units` | Online | Not Started |
| M07 | `POST /locations` | Online | Not Started |
| M08 | `party.create.v1` | Queue | Not Started |
| M09 | `POST /price-lists/publish` | Online | Not Started |
| M10 | `PUT /employees/{id}` | Online | Not Started |
| M11 | `POST /imports` | Online | Not Started |
| M12 | `POST /openings` | Online | Not Started |

## [Phase 03](../dev-docs/phases/03-Inventory-and-scanning.md)

| ID | Primary route or command | Offline | Status |
|---|---|---|---|
| I01 | `GET /stock` | Cached | Not Started |
| I02 | `GET /stock/ledger` | Cached | Not Started |
| I03 | `quick.v1 or receipt.other.v1` | Queue | Not Started |
| I04 | `quick.v1 or stock.issue.v1 or stock.return.v1` | Queue | Not Started |
| I05 | `transfer.ship.v1 or transfer.receive.v1` | Queue | Not Started |
| I06 | `POST /stock/adjustments` | Evidence | Not Started |
| I07 | `count.observe.v1 and POST /counts/{id}/close` | Mixed | Not Started |
| I08 | `GET /trace and POST /recalls` | Cached | Not Started |
| I09 | `GET /replenishment and POST /replenishment/drafts` | Cached | Not Started |
| I10 | `GET /labels/templates` | Local | Not Started |

## [Phase 04](../dev-docs/phases/04-Purchasing-and-inspection.md)

| ID | Primary route or command | Offline | Status |
|---|---|---|---|
| P01 | `po.create.v1` | Queue | Not Started |
| P02 | `grn.receive.v1` | Queue | Not Started |
| P03 | `inspection.record.v1` | Queue | Not Started |
| P04 | `POST /purchases/bills` | Online | Not Started |
| P05 | `purchase.return.v1` | Queue | Not Started |
| P06 | `POST /purchases/credits` | Online | Not Started |

## [Phase 05](../dev-docs/phases/05-Sales-and-dispatch.md)

| ID | Primary route or command | Offline | Status |
|---|---|---|---|
| S01 | `quote.save.v1` | Queue | Not Started |
| S02 | `sale.order.v1` | Queue | Not Started |
| S03 | `POST /sales/supply` | Online | Not Started |
| S04 | `package.seal.v1` | Queue | Not Started |
| S05 | `dispatch.post.v1` | Queue | Not Started |
| S06 | `POST /sales/invoices or POST /sales/sell-now` | Online | Not Started |
| S07 | `sales.return.v1` | Queue | Not Started |
| S08 | `POST /sales/credits` | Online | Not Started |

## [Phase 06](../dev-docs/phases/06-Payments-expenses-and-statements.md)

| ID | Primary route or command | Offline | Status |
|---|---|---|---|
| F01 | `POST /settlements` | Evidence | Not Started |
| F02 | `POST /expenses` | Evidence | Not Started |
| F03 | `GET /statements` | Cached | Not Started |

## [Phase 07](../dev-docs/phases/07-Production-and-costing.md)

| ID | Primary route or command | Offline | Status |
|---|---|---|---|
| W01 | `POST /recipes/{id}/activate` | Online | Not Started |
| W02 | `POST /work-orders/release` | Online | Not Started |
| W03 | `work.issue.v1 or work.return.v1` | Queue | Not Started |
| W04 | `work.consume.v1` | Queue | Not Started |
| W05 | `work.output.capture.v1 and POST /runs/{id}/cost` | Mixed | Not Started |
| W06 | `POST /runs/{id}/close` | Online | Not Started |

## [Phase 08](../dev-docs/phases/08-Job-work-and-tools.md)

| ID | Primary route or command | Offline | Status |
|---|---|---|---|
| J01 | `processor.send.v1` | Queue | Not Started |
| J02 | `processor.receive.v1` | Queue | Not Started |
| J03 | `POST /processor/orders/{id}/close` | Online | Not Started |
| T01 | `POST /assets` | Online | Not Started |
| T02 | `tool.issue.v1` | Queue | Not Started |
| T03 | `tool.return.v1 and POST /assets/{id}/loss` | Mixed | Not Started |
| T04 | `POST /assets/{id}/service` | Evidence | Not Started |

## [Phase 09](../dev-docs/phases/09-Reports-and-analytics.md)

| ID | Primary route or command | Offline | Status |
|---|---|---|---|
| R01 | `GET /reports and POST /exports` | Cached | Not Started |
| R02 | `GET /reports/valuation` | Cached | Not Started |
| R03 | `GET /reports/ageing` | Cached | Not Started |
| R04 | `GET /reports/trade` | Cached | Not Started |
| R05 | `GET /reports/factory` | Cached | Not Started |
| R06 | `GET /reports/exceptions` | Cached | Not Started |

## [Phase 10](../dev-docs/phases/10-Settings-billing-and-platform-operations.md)

| ID | Primary route or command | Offline | Status |
|---|---|---|---|
| C01 | `PUT /settings/alerts` | Online | Not Started |
| C02 | `PUT /settings/automation` | Online | Not Started |
| C03 | `PUT /settings/tax` | Online | Not Started |
| C04 | `PUT /settings/documents` | Online | Not Started |
| C05 | `PUT /settings/inventory` | Online | Not Started |
| C06 | `POST /security/transfer` | Online | Not Started |
| C07 | `POST /billing/checkout` | Online | Not Started |
| C08 | `POST /data/exports` | Online | Not Started |
| C09 | `POST /support/tickets` | Online | Not Started |
| O01 | `GET /staff/companies` | Online | Not Started |
| O02 | `POST /staff/events/{id}/reconcile` | Online | Not Started |
| O03 | `POST /staff/offers` | Online | Not Started |
| O04 | `POST /staff/tickets/{id}/reply` | Online | Not Started |
| O05 | `POST /staff/jobs/{id}/retry` | Online | Not Started |
