# Phase 04 Purchasing and inspection

[Previous](03-Inventory-and-scanning.md) · [Index](../START-HERE.md) · [Next](05-Sales-and-dispatch.md)

**Outcome** — Support fast direct receipts and the complete PO, inspection, bill and return path with no duplicated stock.

**Scope** — 6 screens · P01 · P02 · P03 · P04 · P05 · P06

[Requirements](../shared/PRODUCT.md) · [Engineering guide](../shared/ENGINEERING.md) · [Command and deployment rules](../shared/CONTRACTS.md) · [Test instructions](../verification/RUN.md)

[Advanced master prompt](../MASTER-PROMPT.md) · [Root npm scripts and recovery](../shared/NPM-ARCHITECTURE.md)

## Full-stack implementation prompt

Give a development agent the extracted folder, the repository and this entire file. Keep the implementation, review and handoff prompts separate so the reviewer sees actual changes.

```text
Implement phase 04 of one industrial inventory product. Work as a senior full-stack engineer.
Support fast direct receipts and the complete PO, inspection, bill and return path with no duplicated stock.
Inspect the repository, previous phase handoff and tests first. Read START-HERE.md,
shared/CONTRACTS.md and ENGINEERING sections 2–9. Use the screen IDs below as stable
acceptance IDs. Compare existing code with the deliverables and implement missing work.

Use one Next.js application, one root package.json and one package-lock.json.
Use npm only. Install once at the project root with npm i. Run npm run dev for
the single local origin, npm run build for the full release and npm start to
serve it. No extra manifests or separate API processes. Keep public URLs stable.
Build the UI in src/app with src/features/purchasing. Put the service code
under src/server/services/purchasing and isolate SQL in server-side repositories.
Use typed contracts, parameterized PostgreSQL and the existing single-origin API.
Keep customer and staff access separate. No additional deployment or alternate datastore.
For every screen wire the primary action to its real handler or query. Support
loading, empty, keyboard, narrow screens, validation, conflict and recovery paths.
Implement the per-screen offline mode. Do not loosen a server check for a cached form.
Never use mock success as product behavior. Keep external providers in test mode.

Before coding, trace this example across the UI, API, database and local replica.
I09 → P01 order 100 → receive 60 → accept 55 and reject 5 → return 5 for replacement → receive 45 → bill 100 at ₹10. Paying ₹600 leaves ₹400 at zero test tax.
Implement in small reversible changes. Exercise the transaction and failure paths.
If a supplier PO closes while disconnected, keep the entered goods in a review queue and retain the measured quantities. Do not silently convert to direct receipt. Verify a child inspection cannot run until the GRN is confirmed.
Run the phase checks, then earlier regression checks. Resolve failures within scope.
Deliver code, migration files, test evidence and a handoff using the supplied template.
Label missing integrations and deferred downstream checks precisely.
```

## Implementation order

1. **Entry conditions** — Use 02 suppliers and conversion snapshots and 03 stock service. Implement X02 through payable creation now and its settlement in 06.
2. **Interface** — Let Receive purchase from Home choose an open order or direct supplier. Bind inspection splits to the original receipt line. Keep bill differences, remaining quantities and credit eligibility visible in the document timeline.
3. **Persistence** — Add inspection splits, supply terms, tax snapshots and direct-supply eligibility. Model quantity links between PO, GRN, return and bill. Under lock derive open quantities from accepted and pending quantities, excluding rejected replacement demand only once. Match supplier and receipt ownership.
4. **Offline and sync** — Upload required evidence before final acceptance. Sort supplier creation → PO → GRN → inspection → return by dependency. Cache pending open lines and their versions. Publish downstream changes to supplier, document, inventory, availability and open obligations.
5. **Verification** — Expose open_amount and invoiceable quantities to 06. Verification of paid balance awaits 06. Make direct supply support available for S03.

### Source and release plan

| Concern | Location or check |
|---|---|
| Browser screens | `src/app/` pages listed below and `src/features/purchasing/` |
| Shared components | `src/components/` and browser-safe hooks |
| HTTP and schemas | `src/app/api/v1/` and `src/validations/purchasing/` |
| Business logic | `src/domain/purchasing/` and server-only `src/server/services/purchasing/` |
| Database | `src/server/repositories/purchasing/` with `src/database/connection.ts` and versioned SQL in `src/database/migrations/` |
| Offline behavior | `src/offline/` for authorized device data, outbox and replay. Apply the mode assigned to each screen. |
| Test locations | `tests/unit/purchasing/`, `tests/db/purchasing/` and `tests/e2e/purchasing/` |
| Release | Root `npm run verify` with an isolated database and browser. Test the same build via `npm start`. |

**Suggested build sequence** — P01 → P02 → P03 → P05 → P04 → P06. Keep the original IDs and URLs. A returning ID points to a detail state. Related screens are conditional destinations. Restore source filters on Back.

**Integration proof** — Order 100. Receive 60, pass 55 and return 5 rejects. Accept another 45 and bill exactly 100. The purchase bill changes the payable only.

**Migration plan.** The 38-table baseline is applied once. Check the migration history before adding these relations or their equivalent columns and indexes: `inspection_split`. These are follow-on requirements. Create missing objects incrementally with scoped keys, indexes, security policies and migration tests. Reuse any implemented earlier.

## Contract example

`POST /api/v1/sync/push`

```json
{
  "deviceId": "$device",
  "generation": "$generation",
  "commands": [
    {
      "id": "$command",
      "type": "grn.receive.v1",
      "dependsOn": [],
      "data": {
        "id": "$doc",
        "supplierId": "$party",
        "poId": "$po",
        "expectedVersion": "3",
        "slip": "SL-441",
        "businessDate": "2026-04-15",
        "inspect": true,
        "lines": [
          {
            "sourceLineId": "$line",
            "itemId": "$item",
            "unitId": "$kg",
            "destinationId": "$hold",
            "qty": "60",
            "unitCost": "10"
          }
        ]
      }
    }
  ]
}
```

Substitute authorized fixture identifiers for $ tokens. Use open-period dates and real versions from test data. The server derives actor and tenant from the authenticated context. Send an idempotency key for an online mutation. For a queued command the immutable command ID serves this purpose.

**Expected result** — Expect one GRN and 60 in hold. Passing 55 creates 55 sellable while 5 remain rejected. Returning those 5 and receiving 45 replacement and balance units completes the PO. Exactly 100 may be billed.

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

### P01 Purchase order

`/app/p01-order` · Primary action **Confirm order**

```text
Purchase order                              [Confirm order]
────────────────────────────────────────────────────────
Top      Supplier and date
Main     editable T grid
Summary  ordered and open totals
```

- **Fields and displayed data** — Supplier, receiving location, expected date, T, linked demand?
- **Behavior** — Confirm → send PDF → receive in parts → close. Show ordered, accepted and pending. Closing a short order requires reason. No stock change.
- **Interaction** — Offer Receive and Download PDF on confirmation.
- **Phone** — Stack supplier and date above editable t grid. Keep ordered and open totals reachable above the bottom action.
- **Service** — `po.create.v1`
- **PostgreSQL** — `document`, `doc_line`, `party`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Queue the selected supplier, due date and lines. Resolve provisional suppliers first. Assign the PO number on confirmation. Sending the official PDF is a separate online action.
- **Root source** — `src/app/app/p01-order/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — P02 Goods receipt (GRN). Confirm ordered quantities and open the remaining lines for receipt.

### P02 Goods receipt (GRN)

`/app/p02-receive` · Primary action **Post GRN**

```text
Goods receipt (GRN)                              [Post GRN]
────────────────────────────────────────────────────────
Top      PO lookup or direct
Main     accepted and pending S lines
Summary  inspection switch
```

- **Fields and displayed data** — Supplier, PO if used, supplier slip?, S, unit cost, inspection flag.
- **Behavior** — Default to open PO quantity. Block excess until amended. Receive into inspection hold or accept directly. Prevent duplicate supplier slip for same supplier.
- **Interaction** — Preview destination as Hold or Sellable. Show remaining per line.
- **Phone** — Stack po lookup or direct above accepted and pending s lines. Keep inspection switch reachable above the bottom action.
- **Service** — `grn.receive.v1`
- **PostgreSQL** — `document`, `doc_line`, `line_link`, `stock_key`, `movement`, `balance`, `item_cost`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Check supplier slip uniqueness, PO remaining and inspection flag. Split lots and bins per line. Reject the full command if even one line exceeds authorization.
- **Root source** — `src/app/app/p02-receive/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — P03 Inspection · P04 Purchase bill · I02 Ledger. Inspect held material or bill accepted lines directly.

### P03 Inspection

`/app/p03-inspect` · Primary action **Save inspection**

```text
Inspection                              [Save inspection]
────────────────────────────────────────────────────────
Top      Receipt context
Main     pass fail pending split
Summary  evidence
```

- **Fields and displayed data** — GRN line, pass quantity, fail quantity, pending quantity, defect reason if failed, evidence?
- **Behavior** — Sum must equal inspected scope. Release passed stock. Isolate failures. Held quantities cannot be sold. Keep replacement demand open.
- **Interaction** — Show live unallocated quantity. Keep rejects separate from available.
- **Phone** — Stack receipt context above pass fail pending split. Keep evidence reachable above the bottom action.
- **Service** — `inspection.record.v1`
- **PostgreSQL** — `line_link`, `movement`, `balance`. Add `inspection_split`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Conserve the inspected scope. Move only new passes out of hold. Distinguish failed from still pending. For S07 reference the return instead of a GRN.
- **Root source** — `src/app/app/p03-inspect/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — P04 Purchase bill · P05 Purchase return · S08 Credit note. Route by source. Release passed goods, return rejects or review a sales credit.

### P04 Purchase bill

`/app/p04-bill` · Primary action **Post bill**

```text
Purchase bill                              [Post bill]
────────────────────────────────────────────────────────
Top      Supplier bill header
Main     PO vs receipt vs bill
Summary  tax and due
```

- **Fields and displayed data** — Supplier, unique supplier bill number, bill date, accepted receipt lines, T, due date.
- **Behavior** — Match order, receipt and bill. Show rate variance and require reason. Block repeated billing. Post payable only. Route differences to cost variance report.
- **Interaction** — Highlight mismatched cells. Explain that billed quantities already entered stock.
- **Phone** — Stack supplier bill header above po vs receipt vs bill. Keep tax and due reachable above the bottom action.
- **Service** — `POST /purchases/bills`
- **PostgreSQL** — `document`, `doc_line`, `line_link`, `open_amount`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Match to accepted quantity less earlier bills or eligible direct proof. Record approved price variances separately and create a payable. No stock legs.
- **Root source** — `src/app/app/p04-bill/page.tsx`. Handler entry — `src/app/api/v1/purchases/bills/route.ts`.
- **Next screens** — F01 Payments and refunds · F03 Party statement. Create a payable without receiving the same stock again.

### P05 Purchase return

`/app/p05-return` · Primary action **Post return**

```text
Purchase return                              [Post return]
────────────────────────────────────────────────────────
Top      Source receipt
Main     select held or accepted
Summary  replacement choice
```

- **Fields and displayed data** — Supplier, receipt, S, rejected or accepted origin, reason, replace or credit.
- **Behavior** — Remove from correct bucket. Reopen demand only once for replacement. For billed returns create a draft vendor credit.
- **Interaction** — Preview vendor credit or replacement balance. Prevent double reopening.
- **Phone** — Stack source receipt above select held or accepted. Keep replacement choice reachable above the bottom action.
- **Service** — `purchase.return.v1`
- **PostgreSQL** — `document`, `movement`, `balance`, `line_link`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Remove from the original eligible bucket. Reopen replacement demand once. For billed lines propose a vendor credit without automatically paying it.
- **Root source** — `src/app/app/p05-return/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — P06 Vendor credit · P02 Goods receipt (GRN). Choose vendor credit or replacement demand and retain the source receipt.

### P06 Vendor credit

`/app/p06-credit` · Primary action **Post vendor credit**

```text
Vendor credit                              [Post vendor credit]
────────────────────────────────────────────────────────
Top      Original bill
Main     eligible returned value
Summary  credit allocation
```

- **Fields and displayed data** — Bill, return if applicable, amount, tax breakdown, supplier note number, application?
- **Behavior** — Reduce payable or retain supplier credit. Record refund separately. No stock change.
- **Interaction** — Display unused credit and link to F01 for refund.
- **Phone** — Stack original bill above eligible returned value. Keep credit allocation reachable above the bottom action.
- **Service** — `POST /purchases/credits`
- **PostgreSQL** — `open_amount`, `allocation`, `document`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Limit by eligible billed returns and uncredited value. Application reduces an open payable. Refund proceeds through F01.
- **Root source** — `src/app/app/p06-credit/page.tsx`. Handler entry — `src/app/api/v1/purchases/credits/route.ts`.
- **Next screens** — F03 Party statement · F01 Payments and refunds. Apply unused credit or record a refund against it.

## Acceptance and review

- [ ] **Workflow** — I09 → P01 order 100 → receive 60 → accept 55 and reject 5 → return 5 for replacement → receive 45 → bill 100 at ₹10. Paying ₹600 leaves ₹400 at zero test tax.
- [ ] **Database** — Attempt two bills for the last accepted line. One must be rejected. Reusing a supplier slip with another command ID requires explicit review. Check a repeated receipt response does not increment stock twice.
- [ ] **Reconnect** — If a supplier PO closes while disconnected, keep the entered goods in a review queue and retain the measured quantities. Do not silently convert to direct receipt. Verify a child inspection cannot run until the GRN is confirmed.
- [ ] **Exit** — Expose open_amount and invoiceable quantities to 06. Verification of paid balance awaits 06. Make direct supply support available for S03.

### Independent review prompt

```text
Review phase 04 as a product tester and backend reviewer. Read the actual diff
and run the app. Cover P01, P02, P03, P04, P05, P06 at 1440, 1024 and 360 px.
Cross-check every route, validation, primary action and recovery state above.
Use two tenants and a non-owner database role. Probe only the isolated test fixtures.
Check that no reconnect creates a second official effect. For online-only actions
verify a disconnected attempt cannot produce a success state. Test a lost response.
Trace this failure scenario end to end.
Attempt two bills for the last accepted line. One must be rejected. Reusing a supplier slip with another command ID requires explicit review. Check a repeated receipt response does not increment stock twice.
Report screen ID, reproduction steps, actual result, expected result and evidence.
Fix defects, repeat the checks and explicitly identify untested behavior.
```

### npm verification

Use the root scripts once implemented. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:db` against the test environment. Use `npm run build` followed by `npm run test:e2e` on the built server. Run `npm run test:outbox` for shared queue regressions. The aggregate command `npm run verify` performs these checks in order. Never run schema changes during installation or build.

### Handoff prompt

Copy [the phase handoff](../shared/HANDOFF.md) to `development/handoffs/phase-04.md` and record observed evidence there. List the migration and build IDs, newly supported command versions, local storage upgrades, server and browser checks, deferred integrations and rollback steps. Record evidence in a working copy of [the acceptance register](../verification/ACCEPTANCE.csv) under development/. Never mark a row passed on the basis of this specification alone.

[Previous](03-Inventory-and-scanning.md) · [Index](../START-HERE.md) · [Next](05-Sales-and-dispatch.md)
