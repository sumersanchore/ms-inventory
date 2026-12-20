# Verification register

The active verification entry point is `npm run verify`. Use the [Phase 01 handoff](handoffs/phase-01.md) and its acceptance copy for the current Windows and PostgreSQL evidence. Docker and release approval remain open.

A01 hosted registration and resend checks used mocked Resend responses. The browser registration and offline replay regressions passed against disposable PostgreSQL using loopback preview. Live Vercel readiness reported the database down. Ops owns connectivity and sender setup before Engineering can verify delivery on the release candidate.


## Phase 00 evidence - 20 December 2026

The isolated release passed clean frozen installation, lint, package boundary checks, strict types, build, 27 unit tests, one PostgreSQL integration test and two Chromium tests. Both HTTP probes returned 200. Docker runtime remains unverified. No product scenario has been marked passed. See the [handoff](handoffs/phase-00.md).


Business checks remain open. The [source checklist](../dev-docs/verification/ACCEPTANCE.csv) has 40 phase checks, 10 product scenarios and 12 resilience cases. Track each by phase and check together. Link redacted results, commit, environment and reviewer in Evidence. Keep failed cases In Progress or Blocked with a reason, owner and due phase.

## Test progression

1. **00** Verify clean frozen install, lint, strict types, test discovery, production build, image startup, liveness and configuration errors. Exercise migration checksums, concurrent runner exclusion and repeat invocation in an isolated environment once available.
2. **01** Follow [RUN.md](../dev-docs/verification/RUN.md) with a fresh disposable PostgreSQL 17+ database only. Apply reviewed reference files once. Smoke expects rollback, one movement, head 1, exact replay and shortage. Separately run Playwright outbox-check with simulated delivery. Expect pause, a/b/c sent, applied/applied/conflict/pending. Neither proves production isolation or offline cold launch.
3. **Every feature phase** Run Vitest domain, precision, validation and contract tests. Use real PostgreSQL with deployment grants, two tenants and two devices. Test missing context, pooled reuse, foreign IDs, stale versions, revoked devices, concurrency, rollback, and protected files and jobs. Use Playwright with real HTTP for browser flows, reloads and sync. Exercise keyboard, camera and scanner at 360, 1024, 1280 and 1440 px. Retest prior phases.
4. **02 onward** After positive fixtures confirm visible movements and zero discrepancies using both [reconciliation queries](../dev-docs/verification/reconcile.sql). Add serial, document, allocation, custody and WIP invariants as introduced. Run X01 in 02, X06 and D01–04/D08–11 in 03, X02 across 04/06, X03–05 across 05/06, X07 in 07, X08–09 in 08 and X01–09 as report fixtures in 09. Start access, storage and upgrade tests in 01. Repeat all D cases with X10 in 10.
5. **11** Repeat all 62 on the release candidate, check security and grants, supported devices, real integrations in test mode, old-shell upgrades, recovery and rollback. Capture explain plans at 10,000 SKUs. Measure p95 search under 1 s, online posting under 2 s and local save under 300 ms excluding files. Aim for 20 simple entries synced in 30 s after stable authentication. Verify pilot usability with 8 of 10 owners receiving unassisted within 15 minutes and repeat receipt under 45 seconds. Record actual outcomes separately from targets.

| Phase | Check | Required result or scenario | Status | Evidence |
|---|---|---|---|---|
| 01 | Workflow | Sign up → finish setup → create a warehouse → skip import → Receive purchase. Refresh midway and resume without duplicating the company. | Not Started | — |
| 01 | Database | Throw halfway through provisioning. Verify that retry yields exactly one default warehouse and no orphaned stream. Check another tenant ID on all setup URLs. | Not Started | — |
| 01 | Offline | Cold-start offline after enrollment, deny a revoked vault on next contact and confirm that a disconnected browser without a baseline cannot enter the dashboard. Test an expired unlock lease separately. | Not Started | — |
| 01 | Exit | The Home shortcut can retain its unsent destination until phases 03–05. The shell must already expose the server-confirmed versus pending distinction. No separate API server. | Not Started | — |
| 02 | Workflow | Import 100 rods at 14.8 kg each and ₹60/kg. Preview 1,480 kg and ₹88,800. Retry the batch without doubling balances. | Not Started | — |
| 02 | Database | Import a decimal kg item, a duplicate barcode and a broken unit. A rejected row produces no ledger legs. Post 100 rods at 14.8 kg and ₹60/kg once and reconcile ₹88,800. Verify the opening command can be replayed. | Not Started | — |
| 02 | Offline | Create the same SKU on another device. Confirm offline receipt remains blocked and can be relinked without discarding its captured measurements. Test variable-weight coils and whole-unit serial validation. | Not Started | — |
| 02 | Exit | Hand 03 an item, stock key, base unit, two warehouse locations, starting balances, registry of provisional IDs and an independently callable posting service. | Not Started | — |
| 03 | Workflow | Send 20 units A to B. Receive 18, show 2 in transit, receive 2, count 19 and post loss of 1. Total owned falls only on adjustment. | Not Started | — |
| 03 | Database | Receive one unit, then issue it concurrently from two devices. Expect one accepted issue and one conflict. Test a reserved quantity, expired batch, serial on two locations, partial transit and cancelling a frozen count. | Not Started | — |
| 03 | Offline | Cut connectivity after COMMIT and before acknowledgement. Reload and pull. The movement must appear once. A lost response followed by a replay must return the same document ID and revision. | Not Started | — |
| 03 | Exit | Wire the I09 purchase draft link in 04. Keep stock journal and cost reconciliation checks mandatory for every subsequent posting module. | Not Started | — |
| 04 | Workflow | I09 → P01 order 100 → receive 60 → accept 55 and reject 5 → return 5 for replacement → receive 45 → bill 100 at ₹10. Paying ₹600 leaves ₹400 at zero test tax. | Not Started | — |
| 04 | Database | Attempt two bills for the last accepted line. One must be rejected. Reusing a supplier slip with another command ID requires explicit review. Check a repeated receipt response does not increment stock twice. | Not Started | — |
| 04 | Offline | If a supplier PO closes while disconnected, keep the entered goods in a review queue and retain the measured quantities. Do not silently convert to direct receipt. Verify a child inspection cannot run until the GRN is confirmed. | Not Started | — |
| 04 | Exit | Expose open_amount and invoiceable quantities to 06. Verification of paid balance awaits 06. Make direct supply support available for S03. | Not Started | — |
| 05 | Workflow | Reserve 10 of 12. Ship 6 and show 6 on hand, 4 reserved, 2 available. Invoice without moving stock. Cancel the balance to free 4. Return 2, restock 1 and scrap 1. | Not Started | — |
| 05 | Database | Try billing beyond the dispatched quantity and returning a mismatched serial. Refuse both. A partial release of four increases available from two to six. A direct shipment from a supplier produces zero warehouse legs. | Not Started | — |
| 05 | Offline | Queue a dispatch, expire one of its lots before reconnection and verify no partial posting. Change a price during an offline quote. Reconfirm affected lines before accepting. Preserve original terms in history. | Not Started | — |
| 05 | Exit | Hand 06 the posted receivable, remaining credit and original tax references. Acceptance requires successful online immediate sale as well as separated offline dispatch and invoice. | Not Started | — |
| 06 | Workflow | Allocate ₹600 to a ₹1,000 bill, verify ₹400 due, reverse and verify ₹1,000. Test a ₹200 advance and a refund exceeding unused credit. | Not Started | — |
| 06 | Database | Simultaneously apply ₹600 from two clients against a ₹1,000 bill. Block stale or excess allocation. Confirm no duplicate refund after a request timeout and no cross-party credit application. | Not Started | — |
| 06 | Offline | Save proof offline, pay the bill on another device and reconnect. Keep the evidence visible for reconciliation. Never silently turn it into a second payment. Recompute advances separately from unpaid amounts. | Not Started | — |
| 06 | Exit | Expose job cost references for 07–08. Include trade-to-settlement integration tests and balanced statement totals before publishing reports. | Not Started | — |
| 07 | Workflow | Issue 12 kg at ₹60, return 2 and consume 10. Add ₹100 labour and recover ₹20 scrap. Two finished units cost ₹340 each. WIP closes at zero. | Not Started | — |
| 07 | Database | Attempt recursive BOM activation, consumption exceeding custody and closure with rejected output. Confirm all fail. Split two runs across one work order and verify each actual cost is consumed once. | Not Started | — |
| 07 | Offline | While offline capture output after a material issue. Close the job from a second session first. On replay prevent issue and its dependents from silently opening another run. Preserve measurements for review. | Not Started | — |
| 07 | Exit | Provide R05 a reconcilable cost bridge and R06 an input lot tracing path. Test a revised recipe against a previously released job. | Not Started | — |
| 08 | Workflow | Send 500 kg, receive 450 equivalent and 30 scrap, document 10 loss. Block closure until 10 returns. Issue a drill, reject duplicate checkout, return damaged and restore after service. | Not Started | — |
| 08 | Database | Attempt closure before approval. Try issuing a serviced but unapproved tool. Reject duplicate checkout even if devices submit distinct IDs. Test that the same asset can return to use only after passing service. | Not Started | — |
| 08 | Offline | Record two returns against the same partial outward balance while disconnected. Accept the valid first submission and request reconciliation for excess. Verify two devices cannot each close the same tool issue. | Not Started | — |
| 08 | Exit | Provide R05 pending material, overdue custody and service state. Require material reconciliation and tool checkout uniqueness tests with distinct device IDs. | Not Started | — |
| 09 | Workflow | Trace a shortage through R03 → I01 → I02 → P02. Export the filtered period and verify totals, warehouse and timestamp. Test mixed kg and pieces. | Not Started | — |
| 09 | Database | Add one item with multiple lots and two partial invoices. Assert no multiplied rows and matching ledger totals. Round only at specified boundaries. Test zero revenue, tax exclusion and no cross-tenant export access. | Not Started | — |
| 09 | Offline | Open a report while offline. Confirm the cached-as-of badge remains visible and no partial snapshot is labelled complete. Reconnect during an export and verify the queued job is reused by key. | Not Started | — |
| 09 | Exit | Add explain plans for 10,000 SKUs and latency measurements to the release log. Test cancelled exports, revoked access and regeneration of expired links. | Not Started | — |
| 10 | Workflow | Simulate trial expiry, grace after paid renewal failure and two identical successful callbacks. Restore access once. Revoke support during an open ticket and verify immediate denial. | Not Started | — |
| 10 | Database | Run duplicate and out-of-order webhook events, failed payment with recovery, trial expiry, access epoch rotation and an expired support grant. Confirm subscription edits never post inventory. Run an isolated database restore. | Not Started | — |
| 10 | Offline | Revoke an offline device during queued work. Test recovery without permission escalation. Roll out a service worker update while pending commands exist. Verify old envelopes can replay after a compatible upgrade and remain paused after an incompatible upgrade. | Not Started | — |
| 10 | Exit | Deliver one image digest, release and rollback evidence, scoped role checks, backup and restore evidence, synchronized stock reconciliations, supported browser matrix and remaining constraints. Never describe unimplemented integrations as live. | Not Started | — |
| All | X01 | Import 100 rods at 14.8 kg and ₹60/kg. Repeat batch → 1,480 kg, ₹88,800 once | Not Started | — |
| All | X02 | Order 100, receive 60, approve 55, return 5, receive 45 → 100 accepted. At ₹10 before tax and ₹600 payment, ₹400 due | Not Started | — |
| All | X03 | Reserve 10 of 12, dispatch 6, invoice, release the rest → 6 on hand, 4 reserved then zero, final 6 available | Not Started | — |
| All | X04 | Order 8 against 5. Receive 3 and allocate → Exactly 8 dispatched. Direct supply route leaves warehouse unchanged | Not Started | — |
| All | X05 | From 6 dispatched, return 2, release 1 and scrap 1 → Net sellable gain 1. Refuse a subsequent return of 5 | Not Started | — |
| All | X06 | Transfer 20, receive 18 then 2, count 19 → Transit 2 then zero. Loss 1 only after confirmed adjustment | Not Started | — |
| All | X07 | Issue 12 kg at ₹60, return 2, consume 10, add ₹100, recover ₹20 → Two outputs cost ₹340 each. WIP zero, scrap ₹20 | Not Started | — |
| All | X08 | Send 500 kg, process 450, scrap 30, lose 10 → Close blocked until last 10 returns | Not Started | — |
| All | X09 | Issue a drill twice, return damaged, repair, pass → Second issue blocked. Available only after pass | Not Started | — |
| All | X10 | Trial expiry and renewal failure, repeated provider success → Read-only protection, one entitlement change on verified success | Not Started | — |
| All | D01 | Enable offline, disconnect, save 10 entries, force-close, start offline → Same entries and correct local projection, no live network required | Not Started | — |
| All | D02 | Cut the network just after COMMIT and replay → One receipt, one number, one movement set, one applied effect | Not Started | — |
| All | D03 | Two devices issue the same final unit → One applied, one reviewable conflict, no negative balances | Not Started | — |
| All | D04 | Child issue depends on rejected receipt → Child blocked through restart. Resolve parent explicitly | Not Started | — |
| All | D05 | Close account access while pending, reconnect → No unauthorized posting or cross-owner data visibility | Not Started | — |
| All | D06 | Fill browser quota or deny persistent storage → No false success. Existing queue preserved. Clear recovery options | Not Started | — |
| All | D07 | Force expired cursor, schema upgrade and snapshot interruption → Resume or replace snapshot without deleting pending commands | Not Started | — |
| All | D08 | Reuse ID with mutated quantity, attempt cross-tenant IDs → Reject both and retain original result | Not Started | — |
| All | D09 | Two tabs press Sync, then kill the leader → Another tab retries without duplicate posting | Not Started | — |
| All | D10 | Lost acknowledgement followed by pull containing same movement → Projection reflects it once, including after reload | Not Started | — |
| All | D11 | Roll back a transaction after updating ledger and cursor → No partial stock, revision, number or audit result | Not Started | — |
| All | D12 | Restore backup and reconnect a previously newer client → Mismatched generation blocks silent replay until reconciliation | Not Started | — |
