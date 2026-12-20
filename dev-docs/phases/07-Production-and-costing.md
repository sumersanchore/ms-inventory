# Phase 07 Production and costing

[Previous](06-Payments-expenses-and-statements.md) · [Index](../START-HERE.md) · [Next](08-Job-work-and-tools.md)

**Outcome** — Follow material into work in progress and back into finished goods at actual run cost.

**Scope** — 6 screens · W01 · W02 · W03 · W04 · W05 · W06

[Requirements](../shared/PRODUCT.md) · [Engineering guide](../shared/ENGINEERING.md) · [Command and deployment rules](../shared/CONTRACTS.md) · [Test instructions](../verification/RUN.md)

[Advanced master prompt](../MASTER-PROMPT.md) · [Root npm scripts and recovery](../shared/NPM-ARCHITECTURE.md)

## Full-stack implementation prompt

Give a development agent the extracted folder, the repository and this entire file. Keep the implementation, review and handoff prompts separate so the reviewer sees actual changes.

```text
Implement phase 07 of one industrial inventory product. Work as a senior full-stack engineer.
Follow material into work in progress and back into finished goods at actual run cost.
Inspect the repository, previous phase handoff and tests first. Read START-HERE.md,
shared/CONTRACTS.md and ENGINEERING sections 2–9. Use the screen IDs below as stable
acceptance IDs. Compare existing code with the deliverables and implement missing work.

Use one Next.js application, one root package.json and one package-lock.json.
Use npm only. Install once at the project root with npm i. Run npm run dev for
the single local origin, npm run build for the full release and npm start to
serve it. No extra manifests or separate API processes. Keep public URLs stable.
Build the UI in src/app with src/features/production. Put the service code
under src/server/services/production and isolate SQL in server-side repositories.
Use typed contracts, parameterized PostgreSQL and the existing single-origin API.
Keep customer and staff access separate. No additional deployment or alternate datastore.
For every screen wire the primary action to its real handler or query. Support
loading, empty, keyboard, narrow screens, validation, conflict and recovery paths.
Implement the per-screen offline mode. Do not loosen a server check for a cached form.
Never use mock success as product behavior. Keep external providers in test mode.

Before coding, trace this example across the UI, API, database and local replica.
Issue 12 kg at ₹60, return 2 and consume 10. Add ₹100 labour and recover ₹20 scrap. Two finished units cost ₹340 each. WIP closes at zero.
Implement in small reversible changes. Exercise the transaction and failure paths.
While offline capture output after a material issue. Close the job from a second session first. On replay prevent issue and its dependents from silently opening another run. Preserve measurements for review.
Run the phase checks, then earlier regression checks. Resolve failures within scope.
Deliver code, migration files, test evidence and a handoff using the supplied template.
Label missing integrations and deferred downstream checks precisely.
```

## Implementation order

1. **Entry conditions** — Use 03 stock, 05 order links and 06 cost references. Implement X07 and preserve recipe revision history.
2. **Interface** — Show scaled BOM quantities, planned versus actual usage, issued material, unconsumed custody, WIP value and unresolved rejects. Keep an offline measured output distinct from stock ready for dispatch.
3. **Persistence** — Add run-material links, input-to-output genealogy and a unique cost source. Pin each production run to an activated recipe. Validate recursive components. Transfer into job custody, consume into WIP and allocate actual material, labour, overhead and recovered scrap in a locked finalization.
4. **Offline and sync** — Cache released jobs with recipe, lot and cost versions. Send issues before usage and output capture. Preserve dependency IDs. Validate the run is still open. Stage the measured output for online costing before making it sellable. Publish job, WIP and associated key revisions.
5. **Verification** — Provide R05 a reconcilable cost bridge and R06 an input lot tracing path. Test a revised recipe against a previously released job.

### Source and release plan

| Concern | Location or check |
|---|---|
| Browser screens | `src/app/` pages listed below and `src/features/production/` |
| Shared components | `src/components/` and browser-safe hooks |
| HTTP and schemas | `src/app/api/v1/` and `src/validations/production/` |
| Business logic | `src/domain/production/` and server-only `src/server/services/production/` |
| Database | `src/server/repositories/production/` with `src/database/connection.ts` and versioned SQL in `src/database/migrations/` |
| Offline behavior | `src/offline/` for authorized device data, outbox and replay. Apply the mode assigned to each screen. |
| Test locations | `tests/unit/production/`, `tests/db/production/` and `tests/e2e/production/` |
| Release | Root `npm run verify` with an isolated database and browser. Test the same build via `npm start`. |

**Suggested build sequence** — W01 → W02 → W03 → W04 → W05 → W06. Keep the original IDs and URLs. A returning ID points to a detail state. Related screens are conditional destinations. Restore source filters on Back.

**Integration proof** — Issue 12 kg at ₹60, return 2 kg, consume 10 kg, add ₹100 labour and recover ₹20 scrap. Two finished goods cost ₹340 each. Work in progress ends at zero.

**Migration plan.** The 38-table baseline is applied once. Check the migration history before adding these relations or their equivalent columns and indexes: `genealogy`, `run_material`. These are follow-on requirements. Create missing objects incrementally with scoped keys, indexes, security policies and migration tests. Reuse any implemented earlier.

## Contract example

`POST /api/v1/sync/push`

```json
{
  "deviceId": "$device",
  "generation": "$generation",
  "commands": [
    {
      "id": "$command",
      "type": "work.consume.v1",
      "dependsOn": [],
      "data": {
        "runId": "$run",
        "expectedRunVersion": "3",
        "issueLineId": "$line",
        "inputKeyId": "$key",
        "baseQty": "10",
        "businessDate": "2026-04-15"
      }
    }
  ]
}
```

Substitute authorized fixture identifiers for $ tokens. Use open-period dates and real versions from test data. The server derives actor and tenant from the authenticated context. Send an idempotency key for an online mutation. For a queued command the immutable command ID serves this purpose.

**Expected result** — From 12 kg issued at ₹60 and two returned, consume ten. Add ₹600 WIP from materials. Allocate ₹100 labour and recover ₹20 once. Two accepted units carry ₹340 each and WIP is zero.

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

### W01 Bill of materials

`/app/w01-recipe` · Primary action **Activate revision**

```text
Bill of materials                              [Activate revision]
────────────────────────────────────────────────────────
Top      Output and yield
Main     component editor
Summary  scaled cost preview
```

- **Fields and displayed data** — Output SKU, yield, unit, revision, effective date, component items and quantities, expected scrap?, standard labour?
- **Behavior** — Draft → activate → retire. Reject circular dependencies. Preserve revision on existing jobs.
- **Interaction** — Show cycle path on recursive recipes. Keep old work orders on original revisions.
- **Phone** — Stack output and yield above component editor. Keep scaled cost preview reachable above the bottom action.
- **Service** — `POST /recipes/{id}/activate`
- **PostgreSQL** — `recipe`, `ingredient`, `item`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Detect recursive dependencies using a tenant-scoped recursive query. Retire the previous active recipe atomically. Keep existing runs pinned to the approved version.
- **Root source** — `src/app/app/w01-recipe/page.tsx`. Handler entry — `src/app/api/v1/recipes/[id]/activate/route.ts`.
- **Next screens** — W02 Work order. Pin the recipe revision and scale quantities to the planned yield.

### W02 Work order

`/app/w02-work-order` · Primary action **Release job**

```text
Work order                              [Release job]
────────────────────────────────────────────────────────
Top      Recipe and planned output
Main     required vs available
Summary  job timeline
```

- **Fields and displayed data** — BOM revision, planned output, warehouse, due date, sales order?
- **Behavior** — Scale inputs by planned output divided by recipe yield. Show shortages. Release, start, pause, complete or cancel unused work.
- **Interaction** — Flag shortage lines with I09 links. Explain paused and cancelled states.
- **Phone** — Stack recipe and planned output above required vs available. Keep job timeline reachable above the bottom action.
- **Service** — `POST /work-orders/release`
- **PostgreSQL** — `document`, `production_run`, `recipe`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Scale ingredients by planned yield. Show unmet demand and record recipe ID before release. A cancelled work order with prior usage requires reconciliation.
- **Root source** — `src/app/app/w02-work-order/page.tsx`. Handler entry — `src/app/api/v1/work-orders/release/route.ts`.
- **Next screens** — W03 Material issue · I09 Replenishment. Reserve a job reference and review shortages before issue.

### W03 Material issue

`/app/w03-issue` · Primary action **Issue to job**

```text
Material issue                              [Issue to job]
────────────────────────────────────────────────────────
Top      Job header
Main     required vs issued
Summary  source lot scan
```

- **Fields and displayed data** — Work order, S, excess reason if above plan.
- **Behavior** — Move raw stock into job custody at issue cost. Allow multiple issues. Return unused material at original cost.
- **Interaction** — Offer Return unused next to each issued line. Keep issue cost visible.
- **Phone** — Stack job header above required vs issued. Keep source lot scan reachable above the bottom action.
- **Service** — `work.issue.v1 or work.return.v1`
- **PostgreSQL** — `movement`, `location`, `production_run`. Add `run_material`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Move source to job custody. Require an active job, validate excess and preserve source cost. Unused returns cannot exceed issued less consumed.
- **Root source** — `src/app/app/w03-issue/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — W04 Consumption · W03 current detail. Transfer inputs to job custody. Return unused material against the issue.

### W04 Consumption

`/app/w04-consume` · Primary action **Record consumption**

```text
Consumption                              [Record consumption]
────────────────────────────────────────────────────────
Top      Run selector
Main     issued vs used
Summary  variance panel
```

- **Fields and displayed data** — Work order, issued lines, actual quantities, output run, variance reason?
- **Behavior** — Move issued value to work in progress (WIP). Prevent consuming more than issued. Link input lots to output runs.
- **Interaction** — Show material still in custody separately from WIP. Link input lots to run.
- **Phone** — Stack run selector above issued vs used. Keep variance panel reachable above the bottom action.
- **Service** — `work.consume.v1`
- **PostgreSQL** — `movement`, `wip_entry`. Add `run_material`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Consume from job custody only. Carry actual issue value into WIP with trace links. Block a dependent run after a failed issue.
- **Root source** — `src/app/app/w04-consume/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — W05 Output and costing. Charge only consumed quantities to work in progress.

### W05 Output and costing

`/app/w05-output` · Primary action **Post output**

```text
Output and costing                              [Post output]
────────────────────────────────────────────────────────
Top      Good and held outputs
Main     charges and scrap
Summary  cost bridge
```

- **Fields and displayed data** — Run, finished S, allocated WIP, labour?, overhead?, recoverable scrap value?, rejected quantity?
- **Behavior** — Receive good units or hold rejects. Transfer allocated cost plus charges less recovered scrap to output. Permit partial runs. Show unit cost and residual WIP.
- **Interaction** — Allocate partial WIP explicitly. Block zero denominator and negative output value.
- **Phone** — Stack good and held outputs above charges and scrap. Keep cost bridge reachable above the bottom action.
- **Service** — `work.output.capture.v1 and POST /runs/{id}/cost`
- **PostgreSQL** — `production_run`, `wip_entry`, `movement`. Add `genealogy`.
- **Offline mode · Mixed** — Queue only the event specified below. Require live confirmation for the remaining actions.
- **Handler and acceptance rule** — Queue measured output as a pending production record. Commit finished stock online only after validating cost allocation, rejects and recovery. Ensure no duplicate scrap recognition.
- **Root source** — `src/app/app/w05-output/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts` and `src/app/api/v1/runs/[id]/cost/route.ts`.
- **Next screens** — W06 Scrap and closure · R05 Factory and custody. Confirm actual cost and accepted output before making goods available.

### W06 Scrap and closure

`/app/w06-close` · Primary action **Close work order**

```text
Scrap and closure                              [Close work order]
────────────────────────────────────────────────────────
Top      Scrap and loss split
Main     unresolved balances
Summary  close checklist
```

- **Fields and displayed data** — Job, scrap SKU and S if recoverable, loss quantity and unit, recovery value, reason.
- **Behavior** — Post recoverable scrap once with output. Record irrecoverable waste separately. Require zero unexplained material, open holds and residual WIP before close.
- **Interaction** — Link unresolved values to W03–W05. Display already recovered scrap as read-only.
- **Phone** — Stack scrap and loss split above unresolved balances. Keep close checklist reachable above the bottom action.
- **Service** — `POST /runs/{id}/close`
- **PostgreSQL** — `wip_entry`, `production_run`, `document`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Require zero unexplained material, open holds and WIP before closure. Link unresolved scrap and unit discrepancies back to the run.
- **Root source** — `src/app/app/w06-close/page.tsx`. Handler entry — `src/app/api/v1/runs/[id]/close/route.ts`.
- **Next screens** — R05 Factory and custody · W03 Material issue · W05 Output and costing. Close only after unused material, scrap, holds and work in progress reconcile.

## Acceptance and review

- [ ] **Workflow** — Issue 12 kg at ₹60, return 2 and consume 10. Add ₹100 labour and recover ₹20 scrap. Two finished units cost ₹340 each. WIP closes at zero.
- [ ] **Database** — Attempt recursive BOM activation, consumption exceeding custody and closure with rejected output. Confirm all fail. Split two runs across one work order and verify each actual cost is consumed once.
- [ ] **Reconnect** — While offline capture output after a material issue. Close the job from a second session first. On replay prevent issue and its dependents from silently opening another run. Preserve measurements for review.
- [ ] **Exit** — Provide R05 a reconcilable cost bridge and R06 an input lot tracing path. Test a revised recipe against a previously released job.

### Independent review prompt

```text
Review phase 07 as a product tester and backend reviewer. Read the actual diff
and run the app. Cover W01, W02, W03, W04, W05, W06 at 1440, 1024 and 360 px.
Cross-check every route, validation, primary action and recovery state above.
Use two tenants and a non-owner database role. Probe only the isolated test fixtures.
Check that no reconnect creates a second official effect. For online-only actions
verify a disconnected attempt cannot produce a success state. Test a lost response.
Trace this failure scenario end to end.
Attempt recursive BOM activation, consumption exceeding custody and closure with rejected output. Confirm all fail. Split two runs across one work order and verify each actual cost is consumed once.
Report screen ID, reproduction steps, actual result, expected result and evidence.
Fix defects, repeat the checks and explicitly identify untested behavior.
```

### npm verification

Use the root scripts once implemented. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:db` against the test environment. Use `npm run build` followed by `npm run test:e2e` on the built server. Run `npm run test:outbox` for shared queue regressions. The aggregate command `npm run verify` performs these checks in order. Never run schema changes during installation or build.

### Handoff prompt

Copy [the phase handoff](../shared/HANDOFF.md) to `development/handoffs/phase-07.md` and record observed evidence there. List the migration and build IDs, newly supported command versions, local storage upgrades, server and browser checks, deferred integrations and rollback steps. Record evidence in a working copy of [the acceptance register](../verification/ACCEPTANCE.csv) under development/. Never mark a row passed on the basis of this specification alone.

[Previous](06-Payments-expenses-and-statements.md) · [Index](../START-HERE.md) · [Next](08-Job-work-and-tools.md)
