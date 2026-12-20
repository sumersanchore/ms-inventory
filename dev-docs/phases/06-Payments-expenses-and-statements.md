# Phase 06 Payments expenses and statements

[Previous](05-Sales-and-dispatch.md) · [Index](../START-HERE.md) · [Next](07-Production-and-costing.md)

**Outcome** — Settle invoices and bills without allowing a stale device to allocate the same money twice.

**Scope** — 3 screens · F01 · F02 · F03

[Requirements](../shared/PRODUCT.md) · [Engineering guide](../shared/ENGINEERING.md) · [Command and deployment rules](../shared/CONTRACTS.md) · [Test instructions](../verification/RUN.md)

[Advanced master prompt](../MASTER-PROMPT.md) · [Root npm scripts and recovery](../shared/NPM-ARCHITECTURE.md)

## Full-stack implementation prompt

Give a development agent the extracted folder, the repository and this entire file. Keep the implementation, review and handoff prompts separate so the reviewer sees actual changes.

```text
Implement phase 06 of one industrial inventory product. Work as a senior full-stack engineer.
Settle invoices and bills without allowing a stale device to allocate the same money twice.
Inspect the repository, previous phase handoff and tests first. Read START-HERE.md,
shared/CONTRACTS.md and ENGINEERING sections 2–9. Use the screen IDs below as stable
acceptance IDs. Compare existing code with the deliverables and implement missing work.

Use one Next.js application, one root package.json and one package-lock.json.
Use npm only. Install once at the project root with npm i. Run npm run dev for
the single local origin, npm run build for the full release and npm start to
serve it. No extra manifests or separate API processes. Keep public URLs stable.
Build the UI in src/app with src/features/finance. Put the service code
under src/server/services/finance and isolate SQL in server-side repositories.
Use typed contracts, parameterized PostgreSQL and the existing single-origin API.
Keep customer and staff access separate. No additional deployment or alternate datastore.
For every screen wire the primary action to its real handler or query. Support
loading, empty, keyboard, narrow screens, validation, conflict and recovery paths.
Implement the per-screen offline mode. Do not loosen a server check for a cached form.
Never use mock success as product behavior. Keep external providers in test mode.

Before coding, trace this example across the UI, API, database and local replica.
Allocate ₹600 to a ₹1,000 bill, verify ₹400 due, reverse and verify ₹1,000. Test a ₹200 advance and a refund exceeding unused credit.
Implement in small reversible changes. Exercise the transaction and failure paths.
Save proof offline, pay the bill on another device and reconnect. Keep the evidence visible for reconciliation. Never silently turn it into a second payment. Recompute advances separately from unpaid amounts.
Run the phase checks, then earlier regression checks. Resolve failures within scope.
Deliver code, migration files, test evidence and a handoff using the supplied template.
Label missing integrations and deferred downstream checks precisely.
```

## Implementation order

1. **Entry conditions** — Use 04 trade payables and 05 receivables. Complete deferred X02, X03 and X05 payments. Keep customer money separate from SaaS subscription payments.
2. **Interface** — Use explicit Receive from customer and Pay supplier actions. Show settlement allocations, remaining advance and evidence status. A local proof displays Needs online confirmation and never reduces a due balance.
3. **Persistence** — Add typed payment detail, expense category, cost attribution and reconciliation cases. Lock matching open_amount rows in stable order. Require matching tenant, party, currency and eligible direction. Create compensating allocations for reversals. Never edit money totals as stock adjustments.
4. **Offline and sync** — Keep payment evidence encrypted locally until confirmed online. Upload and validate attachments first. Recheck the statement revision and open amounts after reconnect. Exclude sensitive bank references from general stock sync. Refresh statement snapshots and ageing after commit.
5. **Verification** — Expose job cost references for 07–08. Include trade-to-settlement integration tests and balanced statement totals before publishing reports.

### Source and release plan

| Concern | Location or check |
|---|---|
| Browser screens | `src/app/` pages listed below and `src/features/finance/` |
| Shared components | `src/components/` and browser-safe hooks |
| HTTP and schemas | `src/app/api/v1/` and `src/validations/finance/` |
| Business logic | `src/domain/finance/` and server-only `src/server/services/finance/` |
| Database | `src/server/repositories/finance/` with `src/database/connection.ts` and versioned SQL in `src/database/migrations/` |
| Offline behavior | `src/offline/` for authorized device data, outbox and replay. Apply the mode assigned to each screen. |
| Test locations | `tests/unit/finance/`, `tests/db/finance/` and `tests/e2e/finance/` |
| Release | Root `npm run verify` with an isolated database and browser. Test the same build via `npm start`. |

**Suggested build sequence** — F03 → F01 → F02. Keep the original IDs and URLs. A returning ID points to a detail state. Related screens are conditional destinations. Restore source filters on Back.

**Integration proof** — Against a ₹1,000 bill, settle ₹600, verify ₹400 due, reverse and verify ₹1,000. Offline evidence cannot settle a balance.

**Migration plan.** The 38-table baseline is applied once. Check the migration history before adding these relations or their equivalent columns and indexes: `cost_link`, `expense_category`, `payment_detail`. These are follow-on requirements. Create missing objects incrementally with scoped keys, indexes, security policies and migration tests. Reuse any implemented earlier.

## Contract example

`POST /api/v1/settlements`

```json
{
  "partyId": "$party",
  "direction": "pay_supplier",
  "amount": "600.00",
  "currency": "INR",
  "mode": "bank",
  "reference": "BANK-781",
  "allocations": [
    {
      "documentId": "$bill",
      "amount": "600.00",
      "expectedOpen": "1000.00"
    }
  ]
}
```

Substitute authorized fixture identifiers for $ tokens. Use open-period dates and real versions from test data. The server derives actor and tenant from the authenticated context. Send an idempotency key for an online mutation. For a queued command the immutable command ID serves this purpose.

**Expected result** — One accepted payment creates a linked supplier credit, allocation and a remaining payable of ₹400. A linked reversal restores ₹1,000. No stock movement occurs.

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

### F01 Payments and refunds

`/app/f01-settlement` · Primary action **Record payment**

```text
Payments and refunds                              [Record payment]
────────────────────────────────────────────────────────
Top      Pay or Receive
Main     party and reference
Summary  allocation grid and remainder
```

- **Fields and displayed data** — Party, direction, kind, date, mode, amount, reference?, allocations.
- **Behavior** — Allocate across open bills, invoices or credits. Reject excess allocation. Show unapplied advance separately. Reverse linked allocations before voiding.
- **Interaction** — Use explicit Pay supplier or Receive from customer labels. Require confirmation for unapplied money.
- **Phone** — Stack pay or receive above party and reference. Keep allocation grid and remainder reachable above the bottom action.
- **Service** — `POST /settlements`
- **PostgreSQL** — `document`, `open_amount`, `allocation`. Add `payment_detail`.
- **Offline mode · Evidence** — Save the draft and evidence securely. Recheck live balances and ask the owner to confirm online before posting.
- **Handler and acceptance rule** — Capture reference and proof without changing dues offline. On submit lock both sides in ID order. Prevent duplicate allocations and receipt numbers.
- **Root source** — `src/app/app/f01-settlement/page.tsx`. Handler entry — `src/app/api/v1/settlements/route.ts`.
- **Next screens** — F03 Party statement. Confirm money movement and refresh open amounts without touching stock.

### F02 Expenses

`/app/f02-expense` · Primary action **Save expense**

```text
Expenses                              [Save expense]
────────────────────────────────────────────────────────
Top      Category and payee
Main     amount and receipt
Summary  optional job allocation
```

- **Fields and displayed data** — Category, payee, date, amount, tax?, payment mode, receipt?, job?
- **Behavior** — Post expense. Flag possible duplicate supplier bill. Include production charges once using a linked cost reference.
- **Interaction** — Show matching bills and production cost links before accepting a possible duplicate.
- **Phone** — Stack category and payee above amount and receipt. Keep optional job allocation reachable above the bottom action.
- **Service** — `POST /expenses`
- **PostgreSQL** — `document`, `file_ref`. Add `expense_category`, `cost_link`.
- **Offline mode · Evidence** — Save the draft and evidence securely. Recheck live balances and ask the owner to confirm online before posting.
- **Handler and acceptance rule** — Save the evidence and supplier details locally. Require online duplicate and job-link checks. Never capitalize the same charge twice.
- **Root source** — `src/app/app/f02-expense/page.tsx`. Handler entry — `src/app/api/v1/expenses/route.ts`.
- **Next screens** — R04 Trade and margin · W05 Output and costing. Link approved job charges once. Show other expenses in trade reporting.

### F03 Party statement

`/app/f03-statement` · Primary action **Settle selected**

```text
Party statement                              [Settle selected]
────────────────────────────────────────────────────────
Top      Party role and period
Main     opening and chronological ledger
Summary  ageing footer
```

- **Fields and displayed data** — Party, role, period, open-only filter?
- **Behavior** — Show opening, invoices or bills, credits, allocations, advances, due ageing and closing. Export PDF or record settlement.
- **Interaction** — Open F01 with selected balances. Separate advances from unpaid totals.
- **Phone** — Stack party role and period above opening and chronological ledger. Keep ageing footer reachable above the bottom action.
- **Service** — `GET /statements`
- **PostgreSQL** — `open_amount`, `allocation`, `document`.
- **Offline mode · Cached** — Read a dated, scoped snapshot offline. Fetch fresh data and authorize any mutations online.
- **Handler and acceptance rule** — Rebuild due balances and advances from posted records and voids. Include statement cutoff on every page. Recheck outstanding values online for settlement.
- **Root source** — `src/app/app/f03-statement/page.tsx`. Handler entry — `src/app/api/v1/statements/route.ts`.
- **Next screens** — F01 Payments and refunds. Review open documents before selecting one or more for settlement.

## Acceptance and review

- [ ] **Workflow** — Allocate ₹600 to a ₹1,000 bill, verify ₹400 due, reverse and verify ₹1,000. Test a ₹200 advance and a refund exceeding unused credit.
- [ ] **Database** — Simultaneously apply ₹600 from two clients against a ₹1,000 bill. Block stale or excess allocation. Confirm no duplicate refund after a request timeout and no cross-party credit application.
- [ ] **Reconnect** — Save proof offline, pay the bill on another device and reconnect. Keep the evidence visible for reconciliation. Never silently turn it into a second payment. Recompute advances separately from unpaid amounts.
- [ ] **Exit** — Expose job cost references for 07–08. Include trade-to-settlement integration tests and balanced statement totals before publishing reports.

### Independent review prompt

```text
Review phase 06 as a product tester and backend reviewer. Read the actual diff
and run the app. Cover F01, F02, F03 at 1440, 1024 and 360 px.
Cross-check every route, validation, primary action and recovery state above.
Use two tenants and a non-owner database role. Probe only the isolated test fixtures.
Check that no reconnect creates a second official effect. For online-only actions
verify a disconnected attempt cannot produce a success state. Test a lost response.
Trace this failure scenario end to end.
Simultaneously apply ₹600 from two clients against a ₹1,000 bill. Block stale or excess allocation. Confirm no duplicate refund after a request timeout and no cross-party credit application.
Report screen ID, reproduction steps, actual result, expected result and evidence.
Fix defects, repeat the checks and explicitly identify untested behavior.
```

### npm verification

Use the root scripts once implemented. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:db` against the test environment. Use `npm run build` followed by `npm run test:e2e` on the built server. Run `npm run test:outbox` for shared queue regressions. The aggregate command `npm run verify` performs these checks in order. Never run schema changes during installation or build.

### Handoff prompt

Copy [the phase handoff](../shared/HANDOFF.md) to `development/handoffs/phase-06.md` and record observed evidence there. List the migration and build IDs, newly supported command versions, local storage upgrades, server and browser checks, deferred integrations and rollback steps. Record evidence in a working copy of [the acceptance register](../verification/ACCEPTANCE.csv) under development/. Never mark a row passed on the basis of this specification alone.

[Previous](05-Sales-and-dispatch.md) · [Index](../START-HERE.md) · [Next](07-Production-and-costing.md)
