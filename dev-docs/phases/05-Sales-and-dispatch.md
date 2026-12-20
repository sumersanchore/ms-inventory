# Phase 05 Sales and dispatch

[Previous](04-Purchasing-and-inspection.md) · [Index](../START-HERE.md) · [Next](06-Payments-expenses-and-statements.md)

**Outcome** — Reserve, dispatch, invoice and return goods without reducing on-hand twice.

**Scope** — 8 screens · S01 · S02 · S03 · S04 · S05 · S06 · S07 · S08

[Requirements](../shared/PRODUCT.md) · [Engineering guide](../shared/ENGINEERING.md) · [Command and deployment rules](../shared/CONTRACTS.md) · [Test instructions](../verification/RUN.md)

[Advanced master prompt](../MASTER-PROMPT.md) · [Root npm scripts and recovery](../shared/NPM-ARCHITECTURE.md)

## Full-stack implementation prompt

Give a development agent the extracted folder, the repository and this entire file. Keep the implementation, review and handoff prompts separate so the reviewer sees actual changes.

```text
Implement phase 05 of one industrial inventory product. Work as a senior full-stack engineer.
Reserve, dispatch, invoice and return goods without reducing on-hand twice.
Inspect the repository, previous phase handoff and tests first. Read START-HERE.md,
shared/CONTRACTS.md and ENGINEERING sections 2–9. Use the screen IDs below as stable
acceptance IDs. Compare existing code with the deliverables and implement missing work.

Use one Next.js application, one root package.json and one package-lock.json.
Use npm only. Install once at the project root with npm i. Run npm run dev for
the single local origin, npm run build for the full release and npm start to
serve it. No extra manifests or separate API processes. Keep public URLs stable.
Build the UI in src/app with src/features/sales. Put the service code
under src/server/services/sales and isolate SQL in server-side repositories.
Use typed contracts, parameterized PostgreSQL and the existing single-origin API.
Keep customer and staff access separate. No additional deployment or alternate datastore.
For every screen wire the primary action to its real handler or query. Support
loading, empty, keyboard, narrow screens, validation, conflict and recovery paths.
Implement the per-screen offline mode. Do not loosen a server check for a cached form.
Never use mock success as product behavior. Keep external providers in test mode.

Before coding, trace this example across the UI, API, database and local replica.
Reserve 10 of 12. Ship 6 and show 6 on hand, 4 reserved, 2 available. Invoice without moving stock. Cancel the balance to free 4. Return 2, restock 1 and scrap 1.
Implement in small reversible changes. Exercise the transaction and failure paths.
Queue a dispatch, expire one of its lots before reconnection and verify no partial posting. Change a price during an offline quote. Reconfirm affected lines before accepting. Preserve original terms in history.
Run the phase checks, then earlier regression checks. Resolve failures within scope.
Deliver code, migration files, test evidence and a handoff using the supplied template.
Label missing integrations and deferred downstream checks precisely.
```

## Implementation order

1. **Entry conditions** — Reuse 03 availability and 04 direct-supply proof. Implement X03, X04 and X05. Finish their collection and refund checks in 06.
2. **Interface** — Use one fast online Sell now review. A disconnected sale clearly says Proposed dispatch, invoice pending. Keep original requested, reserved, packed, dispatched, billed and returned totals visible. Never emit an official invoice from cached data.
3. **Persistence** — Add typed order terms, shipments, package lines, external supply, invoice series and line tax references. Under lock consume only reservations for this order. Online Sell now posts dispatch and invoice atomically. Distinct links from invoice to dispatch ensure invoice-only after offline fulfillment.
4. **Offline and sync** — Cache eligible allocations, item tracking, open orders and confirmed prices. Queue order requests, packs, proposed dispatches and return intake. Stop on stale price or shortage. Emit changes for reservations, inventory, documents and financial obligations. Require online final tax documents.
5. **Verification** — Hand 06 the posted receivable, remaining credit and original tax references. Acceptance requires successful online immediate sale as well as separated offline dispatch and invoice.

### Source and release plan

| Concern | Location or check |
|---|---|
| Browser screens | `src/app/` pages listed below and `src/features/sales/` |
| Shared components | `src/components/` and browser-safe hooks |
| HTTP and schemas | `src/app/api/v1/` and `src/validations/sales/` |
| Business logic | `src/domain/sales/` and server-only `src/server/services/sales/` |
| Database | `src/server/repositories/sales/` with `src/database/connection.ts` and versioned SQL in `src/database/migrations/` |
| Offline behavior | `src/offline/` for authorized device data, outbox and replay. Apply the mode assigned to each screen. |
| Test locations | `tests/unit/sales/`, `tests/db/sales/` and `tests/e2e/sales/` |
| Release | Root `npm run verify` with an isolated database and browser. Test the same build via `npm start`. |

**Suggested build sequence** — S01 → S02 → S03 → S04 → S05 → S06 → S07 → S08. Keep the original IDs and URLs. A returning ID points to a detail state. Related screens are conditional destinations. Restore source filters on Back.

**Integration proof** — Reserve 10 of 12 and ship 6. Expect 6 on hand, 4 reserved and 2 available. Invoice without deducting again. Release the 4 to make 6 available.

**Migration plan.** The 38-table baseline is applied once. Check the migration history before adding these relations or their equivalent columns and indexes: `external_supply`, `package_line`, `shipment`, `tax_line`. These are follow-on requirements. Create missing objects incrementally with scoped keys, indexes, security policies and migration tests. Reuse any implemented earlier.

## Contract example

`POST /api/v1/sync/push`

```json
{
  "deviceId": "$device",
  "generation": "$generation",
  "commands": [
    {
      "id": "$command",
      "type": "dispatch.post.v1",
      "dependsOn": [],
      "data": {
        "id": "$doc",
        "orderId": "$order",
        "expectedVersion": "4",
        "shipToId": "$address",
        "businessDate": "2026-04-15",
        "lines": [
          {
            "sourceLineId": "$line",
            "itemId": "$item",
            "keyId": "$key",
            "locationId": "$loc",
            "qty": "6",
            "unitId": "$piece"
          }
        ]
      }
    }
  ]
}
```

Substitute authorized fixture identifiers for $ tokens. Use open-period dates and real versions from test data. The server derives actor and tenant from the authenticated context. Send an idempotency key for an online mutation. For a queued command the immutable command ID serves this purpose.

**Expected result** — Start at 12 on hand and 10 reserved for this order. End at 6 on hand and 4 reserved. Reissue the invoice against the dispatch by ID without further stock changes.

## Shared design system

- Desktop at 1440 px uses a 224 px navy sidebar, 60 px search bar, 24 px gutters and 12 columns. Home, Items, Inventory, Purchases, Sales and Reports stay visible. Enable Production, Job Work and Tools separately. More holds contacts, expenses, labels and settings. Authentication uses a standalone form. Staff use a separate shell.
- Use #14263D navigation, #F5F7FA canvas, white surfaces, #172B40 text, #0859B6 primary, #11664D success and #A12222 errors. Use Inter or system sans, 24/32 titles, 16/24 sections, 14/20 body, tabular figures, 8 px spacing and 6 px corners. Use status words with icons. Reserve filled blue for one primary action.
- At 768–1199 px collapse navigation and move side panels into drawers. Below 768 px use Home, Items, Scan and More with 44 px targets. At 360 px turn rows into labelled cards and use a full-screen editor. Keep sticky actions above the keyboard. Auth and staff retain their own navigation.
- Search by SKU, barcode, serial, party or document. Keep warehouse and date filters on Back. Desktop registers use sticky 44 px rows with identifier, date, party, status and right-aligned quantities or INR. Select a row for detail, linked records and activity. Offer print, export and duplicate as draft where appropriate.
- Use persistent labels. ? means optional. Use search selects for references, date pickers, decimal input for quantities and a scanner with keyboard fallback. Values marked Show are derived. Use India time and ₹1,23,456.78 formatting. Never combine unlike units.

## Data and interaction rules

**Shared document fields.** Auto number, business date, reference?, notes?, attachments?, system status, actor and timestamps. Drafts can be edited or discarded. Review shows stock and financial effects. Post validates everything together. On error keep entries and focus the first failed field. On success show the number, resulting balances and next action. On enrolled devices, supported commands save to the encrypted queue and sync automatically. Only a server acknowledgement confirms a posting. Follow the screen’s offline mode.

**Stock lines (S).** Warehouse, bin if enabled, item, positive quantity, unit, lot or serials if tracked, measured base quantity if variable weight. Show conversion, available balance and projected balance. Split across bins or lots. Require one distinct serial per whole unit. Services never create stock lines.

**Trade lines (T).** Item or service, description?, quantity, unit, rate, discount? in percent or INR, tax code, applicable HSN/SAC. Show taxable value, component taxes and total. Monetary documents include party address snapshot, supply state, tax mode, freight?, rounding?, terms? and due date for credit. Apply discount before tax, round line amounts to paise, sum lines and show rounding separately.

- One active customer admin. Scope every lookup to the current company. Employees are records. Restrict staff views to named authorized operators. India pilot assumptions include two warehouses, 10,000 active SKUs, 2 GB, 5,000 monthly movement documents, ₹499 monthly or ₹4,999 annually plus applicable tax and 14 trial days. Warn at 80% and 100%. During pilot flag excess without blocking safety corrections. Paid renewal failure gets seven days of grace before read-only access.
- Available = sellable on hand − reserved. Holds, transit and vendor custody are separate. Commit a movement once. Never let stock go negative. Use moving weighted average per SKU. Internal movements preserve cost. Orders and invoices alone never move stock. Show before and after, then the linked reference. Reverse posted entries with a reason and a dependency check.
- Show skeletons during fetch, a relevant first action for empty data and Clear filters for no matches. Retain entries on errors. Request online confirmation only where specified. After a timeout check the original request before retrying. Use visible keyboard focus, error summaries, live scan feedback and focus restoration after drawers close.

## Screen specifications

Routes starting with / in **Service** are relative to `/api/v1`. Dotted operations are versioned command types submitted via `POST /api/v1/sync/push`. The first route on each screen is the user interface route. The database entries list the principal relations. The common journal, receipt and audit rules apply in addition. An operation described here is an implementation requirement.

### S01 Quotation

`/app/s01-quote` · Primary action **Send quote**

```text
Quotation                              [Send quote]
────────────────────────────────────────────────────────
Top      Customer and expiry
Main     price lines
Summary  PDF preview
```

- **Fields and displayed data** — Customer, validity, T, terms?
- **Behavior** — Send, accept, decline or expire. Convert accepted lines to order without retyping. Require renewed validity if expired.
- **Interaction** — Expired quotes offer Renew. Convert once from accepted detail.
- **Phone** — Stack customer and expiry above price lines. Keep pdf preview reachable above the bottom action.
- **Service** — `quote.save.v1`
- **PostgreSQL** — `document`, `doc_line`, `party`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Cache the rate decision and validity. Save the quote on sync. Issue official correspondence online. Reconfirm expired prices before conversion.
- **Root source** — `src/app/app/s01-quote/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — S02 Sales order. Convert accepted lines once. Renew expired terms first.

### S02 Sales order

`/app/s02-order` · Primary action **Confirm order**

```text
Sales order                              [Confirm order]
────────────────────────────────────────────────────────
Top      Promise date
Main     requested vs available
Summary  reservation summary
```

- **Fields and displayed data** — Customer, warehouse, promised date, T, reservation choice.
- **Behavior** — Confirm and reserve available units. Backorder shortage. Show reserved, shipped and open. Cancel remainder releases unused reservations.
- **Interaction** — Show Reserve 5 and backorder 3 for demand of 8 against 5.
- **Phone** — Stack promise date above requested vs available. Keep reservation summary reachable above the bottom action.
- **Service** — `sale.order.v1`
- **PostgreSQL** — `document`, `doc_line`, `reservation`, `balance`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Reserve from available after validation. Store the remainder as demand. Show a local request as unconfirmed and never promise stock until accepted.
- **Root source** — `src/app/app/s02-order/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — S03 Backorders and direct supply · S04 Pick and pack · S05 Dispatch and challan. Reserve available stock and keep shortages separate.

### S03 Backorders and direct supply

`/app/s03-shortage` · Primary action **Allocate supply**

```text
Backorders and direct supply                              [Allocate supply]
────────────────────────────────────────────────────────
Top      Demand rows
Main     supply route
Summary  supplier proof
```

- **Fields and displayed data** — Order line, shortage, source warehouse or supplier, route, delivery address for direct supply.
- **Behavior** — Allocate incoming stock or create linked PO. For drop shipment record supplier delivery proof and fulfilled quantity without warehouse receipt or issue. Match supplier bill to proof.
- **Interaction** — Direct route hides warehouse pick and labels zero stock effect.
- **Phone** — Stack demand rows above supply route. Keep supplier proof reachable above the bottom action.
- **Service** — `POST /sales/supply`
- **PostgreSQL** — `line_link`, `document`. Add `external_supply`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Choose allocation, linked procurement or direct delivery. Direct supply requires delivery proof, a billing link and zero warehouse legs.
- **Root source** — `src/app/app/s03-shortage/page.tsx`. Handler entry — `src/app/api/v1/sales/supply/route.ts`.
- **Next screens** — P01 Purchase order · S04 Pick and pack · S06 Invoice. Replenish, allocate or use direct delivery proof without warehouse movement.

### S04 Pick and pack

`/app/s04-pack` · Primary action **Seal package**

```text
Pick and pack                              [Seal package]
────────────────────────────────────────────────────────
Top      Pick list
Main     scan verification
Summary  package contents
```

- **Fields and displayed data** — Order, S, picked quantity, package ID, contents, weight?, dimensions?
- **Behavior** — Pick against allocation, retain reservation, verify serials and print packing slip. Unpack before changing contents.
- **Interaction** — Surface wrong serial beside expected item. Unpack before edits.
- **Phone** — Stack pick list above scan verification. Keep package contents reachable above the bottom action.
- **Service** — `package.seal.v1`
- **PostgreSQL** — `reservation`. Add `shipment`, `package_line`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Require order allocation and distinct serials. Preserve commitments while packing. Reject stale or already sealed packages and keep amendments explicit.
- **Root source** — `src/app/app/s04-pack/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — S05 Dispatch and challan. Check package contents and serials against the allocation.

### S05 Dispatch and challan

`/app/s05-dispatch` · Primary action **Post dispatch**

```text
Dispatch and challan                              [Post dispatch]
────────────────────────────────────────────────────────
Top      Destination
Main     package or direct lines
Summary  carrier and preview
```

- **Fields and displayed data** — Order or direct customer, S, package?, ship-to, carrier?, vehicle?, tracking?, delivery proof?
- **Behavior** — Post dispatch once, consume matching reservation, print delivery challan. Record delivery or failed attempt. Failed delivery requires physical return before restocking.
- **Interaction** — Show reservation consumed and quantity shipped. Failed delivery links to S07.
- **Phone** — Stack destination above package or direct lines. Keep carrier and preview reachable above the bottom action.
- **Service** — `dispatch.post.v1`
- **PostgreSQL** — `document`, `movement`, `balance`, `reservation`. Add `shipment`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Release matched reservations and issue once. Recheck lot expiry and delivery scope. Only a committed dispatch yields a formal challan. Failed transport still needs S07.
- **Root source** — `src/app/app/s05-dispatch/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — S06 Invoice · S07 Sales return. Dispatch once. Invoice confirmed lines or record a physical return.

### S06 Invoice

`/app/s06-invoice` · Primary action **Post invoice**

```text
Invoice                              [Post invoice]
────────────────────────────────────────────────────────
Top      Unbilled deliveries
Main     tax lines
Summary  amount due
```

- **Fields and displayed data** — Customer, unbilled dispatches or service lines, T, due date.
- **Behavior** — Post receivable. Link multiple dispatches. Sell now posts dispatch and invoice atomically. Reprinting or billing an existing dispatch never changes quantity.
- **Interaction** — Use Dispatch and invoice only for direct sale. Explain stock effect in review.
- **Phone** — Stack unbilled deliveries above tax lines. Keep amount due reachable above the bottom action.
- **Service** — `POST /sales/invoices or POST /sales/sell-now`
- **PostgreSQL** — `document`, `doc_line`, `line_link`, `open_amount`. Add `tax_line`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Bill only open deliveries. Online Sell now writes dispatch and invoice in one transaction. When an offline dispatch already synced, use invoice-only with its ID.
- **Root source** — `src/app/app/s06-invoice/page.tsx`. Handler entry — `src/app/api/v1/sales/invoices/route.ts` and `src/app/api/v1/sales/sell-now/route.ts`.
- **Next screens** — F01 Payments and refunds · F03 Party statement. Collect payment or leave the invoice open on the statement.

### S07 Sales return

`/app/s07-return` · Primary action **Receive to hold**

```text
Sales return                              [Receive to hold]
────────────────────────────────────────────────────────
Top      Dispatch lookup
Main     eligible quantity
Summary  condition and outcome
```

- **Fields and displayed data** — Original dispatch, S, reason, condition, disposition, replacement flag.
- **Behavior** — Cap at dispatched less returned. Verify original serial. Receive to hold, inspect, release or scrap. Replacement creates linked order. Credit only billed quantities.
- **Interaction** — Route to inspection. Display remaining returnable balance after each receipt.
- **Phone** — Stack dispatch lookup above eligible quantity. Keep condition and outcome reachable above the bottom action.
- **Service** — `sales.return.v1`
- **PostgreSQL** — `document`, `line_link`, `movement`, `balance`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Limit returns by dispatched quantity less prior returns. Check original serial and value. Receive to hold. Use inspection before releasing any units.
- **Root source** — `src/app/app/s07-return/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — P03 Inspection · S08 Credit note · S02 Sales order. Receive to hold. Inspect before restocking and choose credit or replacement.

### S08 Credit note

`/app/s08-credit` · Primary action **Post credit note**

```text
Credit note                              [Post credit note]
────────────────────────────────────────────────────────
Top      Invoice and reason
Main     eligible tax and value
Summary  settlement choice
```

- **Fields and displayed data** — Invoice, return if physical, reason, amount, tax split, apply amount?
- **Behavior** — Reduce outstanding or leave credit. Refund only unused credit. Block duplicate compensation for replacement.
- **Interaction** — Hide refund for exhausted credit. Show replacement conflict and original order.
- **Phone** — Stack invoice and reason above eligible tax and value. Keep settlement choice reachable above the bottom action.
- **Service** — `POST /sales/credits`
- **PostgreSQL** — `document`, `open_amount`, `allocation`. Add `tax_line`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Cap credit against billed eligible amounts. Exclude compensated replacements. Add a customer credit and expose only the unused part for refund.
- **Root source** — `src/app/app/s08-credit/page.tsx`. Handler entry — `src/app/api/v1/sales/credits/route.ts`.
- **Next screens** — F01 Payments and refunds · F03 Party statement. Refund only the unallocated credit.

## Acceptance and review

- [ ] **Workflow** — Reserve 10 of 12. Ship 6 and show 6 on hand, 4 reserved, 2 available. Invoice without moving stock. Cancel the balance to free 4. Return 2, restock 1 and scrap 1.
- [ ] **Database** — Try billing beyond the dispatched quantity and returning a mismatched serial. Refuse both. A partial release of four increases available from two to six. A direct shipment from a supplier produces zero warehouse legs.
- [ ] **Reconnect** — Queue a dispatch, expire one of its lots before reconnection and verify no partial posting. Change a price during an offline quote. Reconfirm affected lines before accepting. Preserve original terms in history.
- [ ] **Exit** — Hand 06 the posted receivable, remaining credit and original tax references. Acceptance requires successful online immediate sale as well as separated offline dispatch and invoice.

### Independent review prompt

```text
Review phase 05 as a product tester and backend reviewer. Read the actual diff
and run the app. Cover S01, S02, S03, S04, S05, S06, S07, S08 at 1440, 1024 and 360 px.
Cross-check every route, validation, primary action and recovery state above.
Use two tenants and a non-owner database role. Probe only the isolated test fixtures.
Check that no reconnect creates a second official effect. For online-only actions
verify a disconnected attempt cannot produce a success state. Test a lost response.
Trace this failure scenario end to end.
Try billing beyond the dispatched quantity and returning a mismatched serial. Refuse both. A partial release of four increases available from two to six. A direct shipment from a supplier produces zero warehouse legs.
Report screen ID, reproduction steps, actual result, expected result and evidence.
Fix defects, repeat the checks and explicitly identify untested behavior.
```

### npm verification

Use the root scripts once implemented. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:db` against the test environment. Use `npm run build` followed by `npm run test:e2e` on the built server. Run `npm run test:outbox` for shared queue regressions. The aggregate command `npm run verify` performs these checks in order. Never run schema changes during installation or build.

### Handoff prompt

Copy [the phase handoff](../shared/HANDOFF.md) to `development/handoffs/phase-05.md` and record observed evidence there. List the migration and build IDs, newly supported command versions, local storage upgrades, server and browser checks, deferred integrations and rollback steps. Record evidence in a working copy of [the acceptance register](../verification/ACCEPTANCE.csv) under development/. Never mark a row passed on the basis of this specification alone.

[Previous](04-Purchasing-and-inspection.md) · [Index](../START-HERE.md) · [Next](06-Payments-expenses-and-statements.md)
