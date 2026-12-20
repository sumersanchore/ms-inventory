# Phase 09 Reports and analytics

[Previous](08-Job-work-and-tools.md) · [Index](../START-HERE.md) · [Next](10-Settings-billing-and-platform-operations.md)

**Outcome** — Make every dashboard and report total traceable to its business rows and posting cutoff.

**Scope** — 6 screens · R01 · R02 · R03 · R04 · R05 · R06

[Requirements](../shared/PRODUCT.md) · [Engineering guide](../shared/ENGINEERING.md) · [Command and deployment rules](../shared/CONTRACTS.md) · [Test instructions](../verification/RUN.md)

[Advanced master prompt](../MASTER-PROMPT.md) · [Root npm scripts and recovery](../shared/NPM-ARCHITECTURE.md)

## Full-stack implementation prompt

Give a development agent the extracted folder, the repository and this entire file. Keep the implementation, review and handoff prompts separate so the reviewer sees actual changes.

```text
Implement phase 09 of one industrial inventory product. Work as a senior full-stack engineer.
Make every dashboard and report total traceable to its business rows and posting cutoff.
Inspect the repository, previous phase handoff and tests first. Read START-HERE.md,
shared/CONTRACTS.md and ENGINEERING sections 2–9. Use the screen IDs below as stable
acceptance IDs. Compare existing code with the deliverables and implement missing work.

Use one Next.js application, one root package.json and one package-lock.json.
Use npm only. Install once at the project root with npm i. Run npm run dev for
the single local origin, npm run build for the full release and npm start to
serve it. No extra manifests or separate API processes. Keep public URLs stable.
Build the UI in src/app with src/features/reports. Put the service code
under src/server/services/reports and isolate SQL in server-side repositories.
Use typed contracts, parameterized PostgreSQL and the existing single-origin API.
Keep customer and staff access separate. No additional deployment or alternate datastore.
For every screen wire the primary action to its real handler or query. Support
loading, empty, keyboard, narrow screens, validation, conflict and recovery paths.
Implement the per-screen offline mode. Do not loosen a server check for a cached form.
Never use mock success as product behavior. Keep external providers in test mode.

Before coding, trace this example across the UI, API, database and local replica.
Trace a shortage through R03 → I01 → I02 → P02. Export the filtered period and verify totals, warehouse and timestamp. Test mixed kg and pieces.
Implement in small reversible changes. Exercise the transaction and failure paths.
Open a report while offline. Confirm the cached-as-of badge remains visible and no partial snapshot is labelled complete. Reconnect during an export and verify the queued job is reused by key.
Run the phase checks, then earlier regression checks. Resolve failures within scope.
Deliver code, migration files, test evidence and a handoff using the supplied template.
Label missing integrations and deferred downstream checks precisely.
```

## Implementation order

1. **Entry conditions** — Use confirmed projections from 02–08 and the same definitions in Home. Replay X01 through X09 as report fixtures. Reuse A05 and I02 navigation state.
2. **Interface** — Display as-of timestamp, warehouse, unit, filter chips, amount currency and coverage limits. Back from source restores report filters. Exports show pending, ready, failed and expired states.
3. **Persistence** — Add saved_report and export_job. Use parameterized read models, a repeatable-read cutoff and stable ordering. Independently aggregate dispatch cost, tax, sales and credits before joins. Keep R03 analytical receipt ageing separate from moving-average costing.
4. **Offline and sync** — A cached report includes scope, cutoff, generation, revision and query fingerprint. Preserve the last confirmed copy while refreshing. Exclude local projections from official totals. On logout lock the cached result. New exports are online only.
5. **Verification** — Add explain plans for 10,000 SKUs and latency measurements to the release log. Test cancelled exports, revoked access and regeneration of expired links.

### Source and release plan

| Concern | Location or check |
|---|---|
| Browser screens | `src/app/` pages listed below and `src/features/reports/` |
| Shared components | `src/components/` and browser-safe hooks |
| HTTP and schemas | `src/app/api/v1/` and `src/validations/reports/` |
| Business logic | `src/domain/reports/` and server-only `src/server/services/reports/` |
| Database | `src/server/repositories/reports/` with `src/database/connection.ts` and versioned SQL in `src/database/migrations/` |
| Offline behavior | `src/offline/` for authorized device data, outbox and replay. Apply the mode assigned to each screen. |
| Test locations | `tests/unit/reports/`, `tests/db/reports/` and `tests/e2e/reports/` |
| Release | Root `npm run verify` with an isolated database and browser. Test the same build via `npm start`. |

**Suggested build sequence** — R01 → R02 → R03 → R04 → R05 → R06. Keep the original IDs and URLs. A returning ID points to a detail state. Related screens are conditional destinations. Restore source filters on Back.

**Integration proof** — Trace a shortage to its ledger and original receipt. Back preserves filters and scroll. Export the same scope with timestamp. Never add kg and pieces together.

**Migration plan.** The 38-table baseline is applied once. Check the migration history before adding these relations or their equivalent columns and indexes: `export_job`, `genealogy`, `reorder_rule`, `saved_report`. These are follow-on requirements. Create missing objects incrementally with scoped keys, indexes, security policies and migration tests. Reuse any implemented earlier.

## Contract example

`POST /api/v1/exports`

```json
{
  "report": "valuation",
  "warehouseId": "$wh",
  "asOf": "2026-04-15",
  "basis": "posting",
  "format": "xlsx",
  "locale": "en-IN"
}
```

Substitute authorized fixture identifiers for $ tokens. Use open-period dates and real versions from test data. The server derives actor and tenant from the authenticated context. Send an idempotency key for an online mutation. For a queued command the immutable command ID serves this purpose.

**Expected result** — Return a job ID and immutable report scope. On completion provide a private expiring URL after rechecking authorization. Sum value for kg and piece rows without summing incompatible quantities.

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

### R01 Report centre

`/app/r01-reports` · Primary action **Run report**

```text
Report centre                              [Run report]
────────────────────────────────────────────────────────
Top      Search and favourites
Main     grouped reports
Summary  recent exports
```

- **Fields and displayed data** — Report, date range or as-of date, warehouse?, item?, category?, party?, status?
- **Behavior** — Save filters, drill into source, export PDF or XLSX. Show generated time, units and applied filters. Never sum incompatible units.
- **Interaction** — Show saved filters and export progress. Handle expired downloads with Regenerate.
- **Phone** — Stack search and favourites above grouped reports. Keep recent exports reachable above the bottom action.
- **Service** — `GET /reports and POST /exports`
- **PostgreSQL** — `job`. Add `saved_report`, `export_job`.
- **Offline mode · Cached** — Read a dated, scoped snapshot offline. Fetch fresh data and authorize any mutations online.
- **Handler and acceptance rule** — Show cached results with coverage bounds. Issue an export online from a stable scope, revision, locale and filters. Reauthorize download.
- **Root source** — `src/app/app/r01-reports/page.tsx`. Handler entry — `src/app/api/v1/reports/route.ts` and `src/app/api/v1/exports/route.ts`.
- **Next screens** — R02 Stock and valuation · R03 Ageing and demand · R04 Trade and margin · R05 Factory and custody · R06 Trace and exceptions. Choose a report and retain filters across drill-downs.

### R02 Stock and valuation

`/app/r02-value` · Primary action **Inspect SKU**

```text
Stock and valuation                              [Inspect SKU]
────────────────────────────────────────────────────────
Top      As-of filters
Main     quantity and value grid
Summary  custody totals
```

- **Fields and displayed data** — SKU, bin, lot, opening, inward, outward, closing, average cost, value.
- **Behavior** — Offer stock summary, movement, ledger, warehouse comparison, physical variance and valuation. Separate custody stock from on-site totals.
- **Interaction** — Show kg and pieces separately. Reconcile extended value to ledger.
- **Phone** — Stack as-of filters above quantity and value grid. Keep custody totals reachable above the bottom action.
- **Service** — `GET /reports/valuation`
- **PostgreSQL** — `movement`, `item_cost`, `balance`.
- **Offline mode · Cached** — Read a dated, scoped snapshot offline. Fetch fresh data and authorize any mutations online.
- **Handler and acceptance rule** — Use item average at the requested cutoff. Aggregate unlike units only by value. Identify ownership separately from physical location.
- **Root source** — `src/app/app/r02-value/page.tsx`. Handler entry — `src/app/api/v1/reports/valuation/route.ts`.
- **Next screens** — I01 Stock explorer · I02 Ledger. Trace a valuation to one item and the underlying postings.

### R03 Ageing and demand

`/app/r03-demand` · Primary action **Review replenishment**

```text
Ageing and demand                              [Review replenishment]
────────────────────────────────────────────────────────
Top      Idle day control
Main     ageing bands
Summary  shortage list
```

- **Fields and displayed data** — Last issue, days idle, receipt age bands, demand, available, target.
- **Behavior** — Low, zero, slow and dead stock views. Default dead threshold 90 days without issue for positive stock. Use oldest receipts first for age analysis only.
- **Interaction** — Explain oldest-first ageing separately from average costing. Link I09.
- **Phone** — Stack idle day control above ageing bands. Keep shortage list reachable above the bottom action.
- **Service** — `GET /reports/ageing`
- **PostgreSQL** — `movement`, `line_link`. Add `reorder_rule`.
- **Offline mode · Cached** — Read a dated, scoped snapshot offline. Fetch fresh data and authorize any mutations online.
- **Handler and acceptance rule** — Age by receipt layers for analysis, excluding internal relocations from age reset. Show demand and idle days without changing the valuation method.
- **Root source** — `src/app/app/r03-demand/page.tsx`. Handler entry — `src/app/api/v1/reports/ageing/route.ts`.
- **Next screens** — I09 Replenishment · I01 Stock explorer. Review idle stock or open the replenishment calculation.

### R04 Trade and margin

`/app/r04-margin` · Primary action **View transactions**

```text
Trade and margin                              [View transactions]
────────────────────────────────────────────────────────
Top      Sales or purchases tabs
Main     net and cost columns
Summary  party summary
```

- **Fields and displayed data** — Party, document, ordered, fulfilled, returned, net amount, tax, cost, margin.
- **Behavior** — Purchase and sales registers, returns, pending orders, supplier timeliness, gross margin, expenses and dues. Margin uses net sales excluding tax less matched cost.
- **Interaction** — Show deductions and returns in a calculation drawer. Display undefined margin on zero sales.
- **Phone** — Stack sales or purchases tabs above net and cost columns. Keep party summary reachable above the bottom action.
- **Service** — `GET /reports/trade`
- **PostgreSQL** — `document`, `doc_line`, `movement`, `line_link`.
- **Offline mode · Cached** — Read a dated, scoped snapshot offline. Fetch fresh data and authorize any mutations online.
- **Handler and acceptance rule** — Aggregate revenue and matched dispatch cost separately before joining. Exclude tax and deduct linked returns. Zero sales has undefined percentage margin.
- **Root source** — `src/app/app/r04-margin/page.tsx`. Handler entry — `src/app/api/v1/reports/trade/route.ts`.
- **Next screens** — F03 Party statement · S06 Invoice · P04 Purchase bill. Inspect the party and source transaction behind a margin or outstanding amount.

### R05 Factory and custody

`/app/r05-factory` · Primary action **Open job**

```text
Factory and custody                              [Open job]
────────────────────────────────────────────────────────
Top      Production or custody tabs
Main     plan vs actual
Summary  exceptions
```

- **Fields and displayed data** — Job, vendor, planned, actual, output, loss, scrap, cost, pending, due.
- **Behavior** — BOM variance, consumption, production cost, WIP, scrap, overdue job work, issued tools and maintenance history.
- **Interaction** — Distinguish WIP value from issued quantity. Route overdue assets to T03.
- **Phone** — Stack production or custody tabs above plan vs actual. Keep exceptions reachable above the bottom action.
- **Service** — `GET /reports/factory`
- **PostgreSQL** — `production_run`, `wip_entry`, `processing_return`, `checkout`.
- **Offline mode · Cached** — Read a dated, scoped snapshot offline. Fetch fresh data and authorize any mutations online.
- **Handler and acceptance rule** — Show WIP value beside unconsumed custody by unit. Include overdue returns and original document IDs. Avoid multiplying joined input rows.
- **Root source** — `src/app/app/r05-factory/page.tsx`. Handler entry — `src/app/api/v1/reports/factory/route.ts`.
- **Next screens** — W02 Work order · J03 Pending and settlement · T03 Return and damage. Separate job cost, vendor custody and overdue tools.

### R06 Trace and exceptions

`/app/r06-exceptions` · Primary action **Trace source**

```text
Trace and exceptions                              [Trace source]
────────────────────────────────────────────────────────
Top      Lot or serial search
Main     severity filters
Summary  event timeline
```

- **Fields and displayed data** — Lot or serial, expiry, source, destination, variance, actor.
- **Behavior** — Expiry, recall, damaged goods, bill price differences, adjustment log and reversal history.
- **Interaction** — Separate expiry, cost mismatch and reversal types. Recall requires I08 review.
- **Phone** — Stack lot or serial search above severity filters. Keep event timeline reachable above the bottom action.
- **Service** — `GET /reports/exceptions`
- **PostgreSQL** — `movement`, `stock_key`, `audit_event`. Add `genealogy`.
- **Offline mode · Cached** — Read a dated, scoped snapshot offline. Fetch fresh data and authorize any mutations online.
- **Handler and acceptance rule** — Return authorized exception summaries and source IDs. Offline results omit private audit details. Link recalls to an online review.
- **Root source** — `src/app/app/r06-exceptions/page.tsx`. Handler entry — `src/app/api/v1/reports/exceptions/route.ts`.
- **Next screens** — I08 Lot and serial trace · C08 Data and audit. Trace the affected key or inspect an authorized audit record.

## Acceptance and review

- [ ] **Workflow** — Trace a shortage through R03 → I01 → I02 → P02. Export the filtered period and verify totals, warehouse and timestamp. Test mixed kg and pieces.
- [ ] **Database** — Add one item with multiple lots and two partial invoices. Assert no multiplied rows and matching ledger totals. Round only at specified boundaries. Test zero revenue, tax exclusion and no cross-tenant export access.
- [ ] **Reconnect** — Open a report while offline. Confirm the cached-as-of badge remains visible and no partial snapshot is labelled complete. Reconnect during an export and verify the queued job is reused by key.
- [ ] **Exit** — Add explain plans for 10,000 SKUs and latency measurements to the release log. Test cancelled exports, revoked access and regeneration of expired links.

### Independent review prompt

```text
Review phase 09 as a product tester and backend reviewer. Read the actual diff
and run the app. Cover R01, R02, R03, R04, R05, R06 at 1440, 1024 and 360 px.
Cross-check every route, validation, primary action and recovery state above.
Use two tenants and a non-owner database role. Probe only the isolated test fixtures.
Check that no reconnect creates a second official effect. For online-only actions
verify a disconnected attempt cannot produce a success state. Test a lost response.
Trace this failure scenario end to end.
Add one item with multiple lots and two partial invoices. Assert no multiplied rows and matching ledger totals. Round only at specified boundaries. Test zero revenue, tax exclusion and no cross-tenant export access.
Report screen ID, reproduction steps, actual result, expected result and evidence.
Fix defects, repeat the checks and explicitly identify untested behavior.
```

### npm verification

Use the root scripts once implemented. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:db` against the test environment. Use `npm run build` followed by `npm run test:e2e` on the built server. Run `npm run test:outbox` for shared queue regressions. The aggregate command `npm run verify` performs these checks in order. Never run schema changes during installation or build.

### Handoff prompt

Copy [the phase handoff](../shared/HANDOFF.md) to `development/handoffs/phase-09.md` and record observed evidence there. List the migration and build IDs, newly supported command versions, local storage upgrades, server and browser checks, deferred integrations and rollback steps. Record evidence in a working copy of [the acceptance register](../verification/ACCEPTANCE.csv) under development/. Never mark a row passed on the basis of this specification alone.

[Previous](08-Job-work-and-tools.md) · [Index](../START-HERE.md) · [Next](10-Settings-billing-and-platform-operations.md)
