# Phase 03 Inventory and scanning

[Previous](02-Item-masters-and-migration.md) · [Index](../START-HERE.md) · [Next](04-Purchasing-and-inspection.md)

**Outcome** — Move, count and trace stock while ensuring every visible quantity can be explained.

**Scope** — 10 screens · I01 · I02 · I03 · I04 · I05 · I06 · I07 · I08 · I09 · I10

[Requirements](../shared/PRODUCT.md) · [Engineering guide](../shared/ENGINEERING.md) · [Command and deployment rules](../shared/CONTRACTS.md) · [Test instructions](../verification/RUN.md)

## Full-stack implementation prompt

Give a development agent the extracted folder, the repository and this entire file. Keep the implementation, review and handoff prompts separate so the reviewer sees actual changes.

```text
Implement phase 03 of one industrial inventory product. Work as a senior full-stack engineer.
Move, count and trace stock while ensuring every visible quantity can be explained.
Inspect the repository, previous phase handoff and tests first. Read START-HERE.md,
shared/CONTRACTS.md and ENGINEERING sections 2–9. Use the screen IDs below as stable
acceptance IDs. Compare existing code with the deliverables and implement missing work.

Build the screens in apps/web and the stock handlers in shared server packages.
Use typed contracts, parameterized PostgreSQL and the existing single-origin API.
Keep customer and staff access separate. No additional deployment or alternate datastore.
For every screen wire the primary action to its real handler or query. Support
loading, empty, keyboard, narrow screens, validation, conflict and recovery paths.
Implement the per-screen offline mode. Do not loosen a server check for a cached form.
Never use mock success as product behavior. Keep external providers in test mode.

Before coding, trace this example across the UI, API, database and local replica.
Send 20 units A to B. Receive 18, show 2 in transit, receive 2, count 19 and post loss of 1. Total owned falls only on adjustment.
Implement in small reversible changes. Exercise the transaction and failure paths.
Cut connectivity after COMMIT and before acknowledgement. Reload and pull. The movement must appear once. A lost response followed by a replay must return the same document ID and revision.
Run the phase checks, then earlier regression checks. Resolve failures within scope.
Deliver code, migration files, test evidence and a handoff using the supplied template.
Label missing integrations and deferred downstream checks precisely.
```

## Implementation order

1. **Entry conditions** — Use 01 device semantics and 02 catalog and postings. Run X06, D01–D04 and D08–D11. Enforce count locks in every inventory handler, including the SQL example before production use.
2. **Interface** — Build stock explorer, append-only history, scanner, conditional lot capture, transfer timeline and count comparison. Keep confirmed, reserved, held, in-transit and pending values separate. Include a Compare action and a retry button on each blocked command.
3. **Persistence** — Extend the journal with count sessions, location freezes, observations, label templates and recall evidence. Enforce one active freeze per location. Lock stream before source and balance rows. Two legs offset inside an internal transfer. Protect every destination from a cross-tenant key.
4. **Offline and sync** — For each posting publish revisions for documents, keys, changed balances, item cost and incident holds. Queue receipt, issue and transfer legs. Recheck serial uniqueness, count cutoff, source availability and expiry. When an accepted revision is observed, remove its local overlay exactly once.
5. **Verification** — Wire the I09 purchase draft link in 04. Keep stock journal and cost reconciliation checks mandatory for every subsequent posting module.

Use `apps/web/app/api/v1` for HTTP transport, `packages/contracts/src/stock` for schemas and `packages/server/src/stock` for the handlers. Reuse the existing domain and database packages. Add feature code under `apps/web/src/features/stock` and tests under `tests/stock`. These paths are proposed for a new monorepo. Follow an equivalent existing layout where possible.

**Migration plan.** The 38-table baseline is applied once. Check the migration history before adding these relations or their equivalent columns and indexes: `count_line`, `count_scope`, `count_session`, `label_template`, `lot_recall`, `reorder_rule`. These are follow-on requirements. Create missing objects incrementally with scoped keys, indexes, security policies and migration tests. Reuse any implemented earlier.

## Contract example

`POST /api/v1/sync/push`

```json
{
  "deviceId": "$device",
  "generation": "$generation",
  "commands": [
    {
      "id": "$command",
      "type": "quick.v1",
      "dependsOn": [],
      "data": {
        "action": "consume",
        "itemId": "$item",
        "locationId": "$loc",
        "quantity": "1.000",
        "unitCost": null,
        "businessDate": "2026-04-15",
        "reason": "Workshop consumables",
        "expectedItemVersion": "1"
      }
    }
  ]
}
```

Substitute authorized fixture identifiers for $ tokens. Use open-period dates and real versions from test data. The server derives actor and tenant from the authenticated context. Send an idempotency key for an online mutation. For a queued command the immutable command ID serves this purpose.

**Expected result** — Use the untracked consumable fixture. One committed issue returns documentId, rev, number and onHand. Insufficient available quantity gives a reviewable conflict without movement. Replace example date with an open period.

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

### I01 Stock explorer

`/app/i01-balances` · Primary action **View ledger**

```text
Stock explorer                              [View ledger]
────────────────────────────────────────────────────────
Top      Location tabs
Main     searchable SKU grid
Summary  quantity breakdown
```

- **Fields and displayed data** — As-of date?, warehouse?, bin?, category?, SKU?, status?
- **Behavior** — Show sellable, reserved, available, held, transit, issued, vendor-held, value and inbound separately. Drill to ledger.
- **Interaction** — Show sellable less reserved. Open I02 with the same location and date.
- **Phone** — Stack location tabs above searchable sku grid. Keep quantity breakdown reachable above the bottom action.
- **Service** — `GET /stock`
- **PostgreSQL** — `balance`, `location`, `stock_key`, `item_cost`.
- **Offline mode · Cached** — Read a dated, scoped snapshot offline. Fetch fresh data and authorize any mutations online.
- **Handler and acceptance rule** — Return per-bucket quantities and confirmed availability. Join by tenant and tracking key. Missing offline scope is unknown, never zero.

### I02 Ledger

`/app/i02-history` · Primary action **Open source**

```text
Ledger                              [Open source]
────────────────────────────────────────────────────────
Top      Opening strip
Main     chronological rows
Summary  running balance and source
```

- **Fields and displayed data** — Item, date range, location?, lot?, serial?
- **Behavior** — Show opening, signed movements, unit cost, source, running balance and closing. Open source or trace chain.
- **Interaction** — Keep chronological calculation when filtering. Show reversal pairs.
- **Phone** — Stack opening strip above chronological rows. Keep running balance and source reachable above the bottom action.
- **Service** — `GET /stock/ledger`
- **PostgreSQL** — `movement`, `document`, `doc_line`, `change_set`.
- **Offline mode · Cached** — Read a dated, scoped snapshot offline. Fetch fresh data and authorize any mutations online.
- **Handler and acceptance rule** — Order by revision and leg. Calculate opening before filtering visible rows. Show local coverage bounds and preserve the source link.

### I03 Other receipt

`/app/i03-receipt` · Primary action **Post receipt**

```text
Other receipt                              [Post receipt]
────────────────────────────────────────────────────────
Top      Origin and reason
Main     scan lines
Summary  cost impact
```

- **Fields and displayed data** — S, source, reason, unit cost, evidence?
- **Behavior** — Add stock for non-purchase receipts only. Direct supplier deliveries to GRN.
- **Interaction** — Supplier source opens P02 with entries preserved.
- **Phone** — Stack origin and reason above scan lines. Keep cost impact reachable above the bottom action.
- **Service** — `quick.v1 or receipt.other.v1`
- **PostgreSQL** — `movement`, `balance`, `item_cost`, `document`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Use quick.v1 for one untracked consumable in the base unit. Route a supplier delivery to P02. Reject invalid costs, count locks and duplicate evidence.

### I04 Internal issue and return

`/app/i04-issue` · Primary action **Review movement**

```text
Internal issue and return                              [Review movement]
────────────────────────────────────────────────────────
Top      Issue or Return
Main     recipient and purpose
Summary  available or outstanding lines
```

- **Fields and displayed data** — S, department or employee, purpose, original issue on return.
- **Behavior** — Issue consumables to expense or move reusable material to custody. Return only unreturned quantity at issue cost.
- **Interaction** — Show custody versus consumption in the button confirmation.
- **Phone** — Stack issue or return above recipient and purpose. Keep available or outstanding lines reachable above the bottom action.
- **Service** — `quick.v1 or stock.issue.v1 or stock.return.v1`
- **PostgreSQL** — `balance`, `movement`, `employee`, `location`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Use quick.v1 only for the narrow consumption example. Production uses typed recipient and purpose. Custody moves two legs. Cap returns by the unreturned source quantity.

### I05 Transfer

`/app/i05-transfer` · Primary action **Dispatch transfer**

```text
Transfer                              [Dispatch transfer]
────────────────────────────────────────────────────────
Top      From → To
Main     scanned items
Summary  dispatched and received timeline
```

- **Fields and displayed data** — Origin S, destination warehouse and bin, ship date, expected date?, carrier?
- **Behavior** — Dispatch moves to transit. Receive partial quantities into destination. Keep shortage in transit until received or written off with reason.
- **Interaction** — Switch to Receive remaining after dispatch. Block identical locations.
- **Phone** — Stack from → to above scanned items. Keep dispatched and received timeline reachable above the bottom action.
- **Service** — `transfer.ship.v1 or transfer.receive.v1`
- **PostgreSQL** — `document`, `line_link`, `location`, `balance`, `movement`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Link arrivals to shipped lines. Use a transit location and preserve company value. A receipt depends on dispatch and cannot exceed open transit.

### I06 Adjustment

`/app/i06-adjust` · Primary action **Post adjustment**

```text
Adjustment                              [Post adjustment]
────────────────────────────────────────────────────────
Top      Gain or loss
Main     reason and evidence
Summary  before and after
```

- **Fields and displayed data** — S, gain or loss, reason, evidence?, cost for gain.
- **Behavior** — Preview signed delta. Block reducing below reserved quantity. Require explicit confirmation.
- **Interaction** — For reserved conflicts show maximum removable and link to S02.
- **Phone** — Stack gain or loss above reason and evidence. Keep before and after reachable above the bottom action.
- **Service** — `POST /stock/adjustments`
- **PostgreSQL** — `document`, `balance`, `movement`, `audit_event`.
- **Offline mode · Evidence** — Save the draft and evidence securely. Recheck live balances and ask the owner to confirm online before posting.
- **Handler and acceptance rule** — Collect count, evidence and purpose locally. Require online comparison to current reserved stock and explicit value approval before adjustment.

### I07 Physical count

`/app/i07-count` · Primary action **Start count**

```text
Physical count                              [Start count]
────────────────────────────────────────────────────────
Top      Locked scope
Main     blind entry
Summary  variance review
```

- **Fields and displayed data** — Location, cutoff, item scope, counted base quantities including zero, reason per variance.
- **Behavior** — Freeze selected bins during count. Blind entry → compare → recount or post adjustment → unlock. Cancel releases lock. Blank means uncounted.
- **Interaction** — Do not reveal expected values until comparison. Provide explicit zero and unlock on cancel.
- **Phone** — Stack locked scope above blind entry. Keep variance review reachable above the bottom action.
- **Service** — `count.observe.v1 and POST /counts/{id}/close`
- **PostgreSQL** — `movement`. Add `count_session`, `count_scope`, `count_line`.
- **Offline mode · Mixed** — Queue only the event specified below. Require live confirmation for the remaining actions.
- **Handler and acceptance rule** — Freeze scope online. Queue observations under the granted cutoff. A changed cutoff requires review. Closing, cancellation and unlock require a server response.

### I08 Lot and serial trace

`/app/i08-trace` · Primary action **Place on hold**

```text
Lot and serial trace                              [Place on hold]
────────────────────────────────────────────────────────
Top      Search code
Main     movement timeline
Summary  affected lots and customers
```

- **Fields and displayed data** — Item, batch code or serial, manufacture date?, expiry if controlled, certificate?
- **Behavior** — Show supplier through consumption and shipment. Block expired issues. Suggest earliest eligible expiry. Recall places remaining units on hold and lists affected customers.
- **Interaction** — Show expiry badge with date. Preview affected stock before recall.
- **Phone** — Stack search code above movement timeline. Keep affected lots and customers reachable above the bottom action.
- **Service** — `GET /trace and POST /recalls`
- **PostgreSQL** — `stock_key`, `movement`. Add `lot_recall`.
- **Offline mode · Cached** — Read a dated, scoped snapshot offline. Fetch fresh data and authorize any mutations online.
- **Handler and acceptance rule** — Trace cached history with a coverage banner. Require online confirmation to hold or recall. Recheck blocked and expired keys during posting.

### I09 Replenishment

`/app/i09-reorder` · Primary action **Draft purchase orders**

```text
Replenishment                              [Draft purchase orders]
────────────────────────────────────────────────────────
Top      Shortages
Main     demand calculation drawer
Summary  supplier groups
```

- **Fields and displayed data** — Warehouse, vendor?, lead days?, target override?
- **Behavior** — Show projected availability = available + open inbound − unreserved demand. At or below trigger suggest target less projected. Group selected shortages into draft POs.
- **Interaction** — Show inbound deductions and existing drafts to prevent repeat ordering.
- **Phone** — Stack shortages above demand calculation drawer. Keep supplier groups reachable above the bottom action.
- **Service** — `GET /replenishment and POST /replenishment/drafts`
- **PostgreSQL** — `balance`, `document`. Add `reorder_rule`.
- **Offline mode · Cached** — Read a dated, scoped snapshot offline. Fetch fresh data and authorize any mutations online.
- **Handler and acceptance rule** — Subtract unreserved demand from available plus confirmed inbound. Deduplicate supplier drafts online by shortage set and current purchase state.

### I10 Labels and scanner

`/app/i10-labels` · Primary action **Print labels**

```text
Labels and scanner                              [Print labels]
────────────────────────────────────────────────────────
Top      Item selector
Main     size and copies
Summary  live label preview
```

- **Fields and displayed data** — Item or lot or serial, barcode type, label dimensions, copies, printer?
- **Behavior** — Preview QR or Code 128, print PDF, test scan. Unknown codes offer lookup. Prevent duplicate active codes. Provide keyboard fallback.
- **Interaction** — Test scan before print. Offer typed code when camera access fails.
- **Phone** — Stack item selector above size and copies. Keep live label preview reachable above the bottom action.
- **Service** — `GET /labels/templates`
- **PostgreSQL** — `barcode`, `stock_key`. Add `label_template`.
- **Offline mode · Local** — Use approved cached data locally. Do not mint new official identities.
- **Handler and acceptance rule** — Render approved cached labels using stable codes and units. Unknown scans offer lookup. Creation of new global codes and template changes requires connectivity.

## Acceptance and review

- [ ] **Workflow** — Send 20 units A to B. Receive 18, show 2 in transit, receive 2, count 19 and post loss of 1. Total owned falls only on adjustment.
- [ ] **Database** — Receive one unit, then issue it concurrently from two devices. Expect one accepted issue and one conflict. Test a reserved quantity, expired batch, serial on two locations, partial transit and cancelling a frozen count.
- [ ] **Reconnect** — Cut connectivity after COMMIT and before acknowledgement. Reload and pull. The movement must appear once. A lost response followed by a replay must return the same document ID and revision.
- [ ] **Exit** — Wire the I09 purchase draft link in 04. Keep stock journal and cost reconciliation checks mandatory for every subsequent posting module.

### Independent review prompt

```text
Review phase 03 as a product tester and backend reviewer. Read the actual diff
and run the app. Cover I01, I02, I03, I04, I05, I06, I07, I08, I09, I10 at 1440, 1024 and 360 px.
Cross-check every route, validation, primary action and recovery state above.
Use two tenants and a non-owner database role. Probe only the isolated test fixtures.
Check that no reconnect creates a second official effect. For online-only actions
verify a disconnected attempt cannot produce a success state. Test a lost response.
Trace this failure scenario end to end.
Receive one unit, then issue it concurrently from two devices. Expect one accepted issue and one conflict. Test a reserved quantity, expired batch, serial on two locations, partial transit and cancelling a frozen count.
Report screen ID, reproduction steps, actual result, expected result and evidence.
Fix defects, repeat the checks and explicitly identify untested behavior.
```

### Handoff prompt

Update [the phase handoff](../shared/HANDOFF.md) in a new phase-specific copy. List the migration and build IDs, newly supported command versions, local storage upgrades, server and browser checks, deferred integrations and rollback steps. Record evidence in [the acceptance register](../verification/ACCEPTANCE.csv). Never mark a row passed on the basis of this specification alone.

[Previous](02-Item-masters-and-migration.md) · [Index](../START-HERE.md) · [Next](04-Purchasing-and-inspection.md)
