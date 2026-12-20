# Phase 08 Job work and tools

[Previous](07-Production-and-costing.md) · [Index](../START-HERE.md) · [Next](09-Reports-and-analytics.md)

**Outcome** — Track materials sent outside and tools issued to workers through separate, auditable custody paths.

**Scope** — 7 screens · J01 · J02 · J03 · T01 · T02 · T03 · T04

[Requirements](../shared/PRODUCT.md) · [Engineering guide](../shared/ENGINEERING.md) · [Command and deployment rules](../shared/CONTRACTS.md) · [Test instructions](../verification/RUN.md)

[Advanced master prompt](../MASTER-PROMPT.md) · [Root npm scripts and recovery](../shared/NPM-ARCHITECTURE.md)

## Full-stack implementation prompt

Give a development agent the extracted folder, the repository and this entire file. Keep the implementation, review and handoff prompts separate so the reviewer sees actual changes.

```text
Implement phase 08 of one industrial inventory product. Work as a senior full-stack engineer.
Track materials sent outside and tools issued to workers through separate, auditable custody paths.
Inspect the repository, previous phase handoff and tests first. Read START-HERE.md,
shared/CONTRACTS.md and ENGINEERING sections 2–9. Use the screen IDs below as stable
acceptance IDs. Compare existing code with the deliverables and implement missing work.

Use one Next.js application, one root package.json and one package-lock.json.
Use npm only. Install once at the project root with npm i. Run npm run dev for
the single local origin, npm run build for the full release and npm start to
serve it. No extra manifests or separate API processes. Keep public URLs stable.
Build the UI in src/app with src/features/custody. Put the service code
under src/server/services/custody and isolate SQL in server-side repositories.
Use typed contracts, parameterized PostgreSQL and the existing single-origin API.
Keep customer and staff access separate. No additional deployment or alternate datastore.
For every screen wire the primary action to its real handler or query. Support
loading, empty, keyboard, narrow screens, validation, conflict and recovery paths.
Implement the per-screen offline mode. Do not loosen a server check for a cached form.
Never use mock success as product behavior. Keep external providers in test mode.

Before coding, trace this example across the UI, API, database and local replica.
Send 500 kg, receive 450 equivalent and 30 scrap, document 10 loss. Block closure until 10 returns. Issue a drill, reject duplicate checkout, return damaged and restore after service.
Implement in small reversible changes. Exercise the transaction and failure paths.
Record two returns against the same partial outward balance while disconnected. Accept the valid first submission and request reconciliation for excess. Verify two devices cannot each close the same tool issue.
Run the phase checks, then earlier regression checks. Resolve failures within scope.
Deliver code, migration files, test evidence and a handoff using the supplied template.
Label missing integrations and deferred downstream checks precisely.
```

## Implementation order

1. **Entry conditions** — Use 02 employee and vendor identities, 03 typed custody locations and 06 charge links. Run X08 and X09. No employee user accounts are created.
2. **Interface** — Show pending returns per outward challan in input equivalents. On tool scan show tag, current holder, next return and service state. Damage redirects immediately to unavailable maintenance custody.
3. **Persistence** — Add signed job terms, exchange factors, service records and charge links. Link every inward split to an eligible outward line. Validate quantity conservation in original input units. Keep one open checkout per serialized tool. Use scoped locks and the partial unique index in 001_core.sql.
4. **Offline and sync** — Cache open outward lines, expected equivalents and asset status. Queue outward, inward, checkout and usable or damaged check-in. Require approved losses and retirement online. Update custody balances, receipt links and status together. A failed duplicate checkout cannot change the holder.
5. **Verification** — Provide R05 pending material, overdue custody and service state. Require material reconciliation and tool checkout uniqueness tests with distinct device IDs.

### Source and release plan

| Concern | Location or check |
|---|---|
| Browser screens | `src/app/` pages listed below and `src/features/custody/` |
| Shared components | `src/components/` and browser-safe hooks |
| HTTP and schemas | `src/app/api/v1/` and `src/validations/custody/` |
| Business logic | `src/domain/custody/` and server-only `src/server/services/custody/` |
| Database | `src/server/repositories/custody/` with `src/database/connection.ts` and versioned SQL in `src/database/migrations/` |
| Offline behavior | `src/offline/` for authorized device data, outbox and replay. Apply the mode assigned to each screen. |
| Test locations | `tests/unit/custody/`, `tests/db/custody/` and `tests/e2e/custody/` |
| Release | Root `npm run verify` with an isolated database and browser. Test the same build via `npm start`. |

**Suggested build sequence** — J01 → J02 → J03 → T01 → T02 → T03 → T04. Keep the original IDs and URLs. A returning ID points to a detail state. Related screens are conditional destinations. Restore source filters on Back.

**Integration proof** — Reconcile 500 kg sent with 450 kg equivalent output, 30 kg scrap and 10 kg approved loss. Keep 10 kg outstanding. Separately reject a duplicate tool checkout and block a damaged tool until service passes.

**Migration plan.** The 38-table baseline is applied once. Check the migration history before adding these relations or their equivalent columns and indexes: `cost_link`, `job_terms`, `tool_service`. These are follow-on requirements. Create missing objects incrementally with scoped keys, indexes, security policies and migration tests. Reuse any implemented earlier.

## Contract example

`POST /api/v1/sync/push`

```json
{
  "deviceId": "$device",
  "generation": "$generation",
  "commands": [
    {
      "id": "$command",
      "type": "processor.receive.v1",
      "dependsOn": [],
      "data": {
        "id": "$doc",
        "outwardLineId": "$line",
        "expectedVersion": "2",
        "outputItemId": "$item",
        "outputQty": "450",
        "processedEq": "450",
        "scrap": "30",
        "unused": "0",
        "lossProposed": "10",
        "baseUnitId": "$kg"
      }
    }
  ]
}
```

Substitute authorized fixture identifiers for $ tokens. Use open-period dates and real versions from test data. The server derives actor and tenant from the authenticated context. Send an idempotency key for an online mutation. For a queued command the immutable command ID serves this purpose.

**Expected result** — Outward 500 kg less 450 equivalent and 30 scrap leaves 20 unreconciled. Ten are proposed loss and ten are outstanding. Approving the loss and receiving the final ten allows closure. Match the charge once.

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

### J01 Outward challan

`/app/j01-outward` · Primary action **Issue challan**

```text
Outward challan                              [Issue challan]
────────────────────────────────────────────────────────
Top      Vendor and operation
Main     input scans
Summary  expected return and charges
```

- **Fields and displayed data** — Processor, operation, input S, expected output SKU and conversion, due date, agreed rate?
- **Behavior** — Transfer to vendor custody. Print challan and show due quantities. Ownership stays with business.
- **Interaction** — Preview company ownership and vendor location. Offer printable gate copy.
- **Phone** — Stack vendor and operation above input scans. Keep expected return and charges reachable above the bottom action.
- **Service** — `processor.send.v1`
- **PostgreSQL** — `document`, `movement`, `location`. Add `job_terms`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Capture processor, operation, ratio, expected return and outward quantities. Move owned goods to vendor custody after validation. Number official challan online.
- **Root source** — `src/app/app/j01-outward/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — J02 Inward receipt · J03 Pending and settlement. Print the confirmed outward challan and track vendor-held stock.

### J02 Inward receipt

`/app/j02-inward` · Primary action **Receive material**

```text
Inward receipt                              [Receive material]
────────────────────────────────────────────────────────
Top      Challan lookup
Main     equivalent input allocation
Summary  pending meter
```

- **Fields and displayed data** — Outward reference, consumed input equivalent, output S, unused returns, scrap, process loss, charges?, inspection flag.
- **Behavior** — Accept partial deliveries. Reduce vendor custody by reconciled input equivalents. Record processed output, unused returns and scrap separately.
- **Interaction** — Keep unlike units separate. Explain conversion factor and reject over-allocation.
- **Phone** — Stack challan lookup above equivalent input allocation. Keep pending meter reachable above the bottom action.
- **Service** — `processor.receive.v1`
- **PostgreSQL** — `processing_return`, `line_link`, `movement`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Match each outward line. Account for actual output and equivalent input separately. Convert loss proposals into an unresolved hold until online approval.
- **Root source** — `src/app/app/j02-inward/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — J03 Pending and settlement · J02 current detail. Receive in parts using input equivalents, with scrap and loss shown separately.

### J03 Pending and settlement

`/app/j03-settlement` · Primary action **Close challan**

```text
Pending and settlement                              [Close challan]
────────────────────────────────────────────────────────
Top      Due queue
Main     challan history
Summary  charge and reconciliation checklist
```

- **Fields and displayed data** — Vendor?, challan?, due range?, charge bill, loss explanation if relevant.
- **Behavior** — Show pending quantity and overdue days. Match charges once. Close when input equivalents reconcile and charges are recorded or waived.
- **Interaction** — Show remaining input in base units. Link existing charge bill before adding cost.
- **Phone** — Stack due queue above challan history. Keep charge and reconciliation checklist reachable above the bottom action.
- **Service** — `POST /processor/orders/{id}/close`
- **PostgreSQL** — `processing_return`, `document`. Add `job_terms`, `cost_link`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Approve loss with reason. Require remaining equivalent input of zero, match final charges once and freeze closure evidence.
- **Root source** — `src/app/app/j03-settlement/page.tsx`. Handler entry — `src/app/api/v1/processor/orders/[id]/close/route.ts`.
- **Next screens** — P04 Purchase bill · J02 Inward receipt · R05 Factory and custody. Resolve pending input and charges before closing the challan.

### T01 Asset register

`/app/t01-assets` · Primary action **Register asset**

```text
Asset register                              [Register asset]
────────────────────────────────────────────────────────
Top      Tag search
Main     availability roster
Summary  history and warranty
```

- **Fields and displayed data** — Asset tag, item, serial, location, condition, acquisition date?, warranty?, service interval?
- **Behavior** — One active asset per serialized tool. Show available, issued, maintenance, lost or retired.
- **Interaction** — Duplicate serial opens existing asset. Keep service date in list.
- **Phone** — Stack tag search above availability roster. Keep history and warranty reachable above the bottom action.
- **Service** — `POST /assets`
- **PostgreSQL** — `asset`, `stock_key`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Create against a serialized item only. Require a unique active tag, current condition and valid location. Reuse the underlying stock key.
- **Root source** — `src/app/app/t01-assets/page.tsx`. Handler entry — `src/app/api/v1/assets/route.ts`.
- **Next screens** — T02 Tool issue · T04 Maintenance. Select an available serialized tool or open its service record.

### T02 Tool issue

`/app/t02-checkout` · Primary action **Issue tool**

```text
Tool issue                              [Issue tool]
────────────────────────────────────────────────────────
Top      Scan tag
Main     employee search
Summary  due date and condition
```

- **Fields and displayed data** — Available tag, employee, department, due date, condition out, job?
- **Behavior** — Move to employee custody. Print slip. Prevent second checkout. Alert when overdue.
- **Interaction** — Show current holder when unavailable. Print acknowledgement after issue.
- **Phone** — Stack scan tag above employee search. Keep due date and condition reachable above the bottom action.
- **Service** — `tool.issue.v1`
- **PostgreSQL** — `asset`, `checkout`, `employee`, `location`, `movement`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Check service status, availability and active holder. An open-checkout unique index safeguards races. Return a conflict with the current custody reference.
- **Root source** — `src/app/app/t02-checkout/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — T03 Return and damage. Record the current holder and expected return.

### T03 Return and damage

`/app/t03-checkin` · Primary action **Record return**

```text
Return and damage                              [Record return]
────────────────────────────────────────────────────────
Top      Existing slip
Main     condition cards
Summary  evidence and next location
```

- **Fields and displayed data** — Issue, returned date, condition in, damage notes?, photo?, loss reason if missing.
- **Behavior** — Return usable tools to stock. Route damage to maintenance. Confirm loss before write-off.
- **Interaction** — Damaged routes to T04. Lost requires explicit write-off review.
- **Phone** — Stack existing slip above condition cards. Keep evidence and next location reachable above the bottom action.
- **Service** — `tool.return.v1 and POST /assets/{id}/loss`
- **PostgreSQL** — `checkout`, `stock_key`, `movement`. Add `tool_service`.
- **Offline mode · Mixed** — Queue only the event specified below. Require live confirmation for the remaining actions.
- **Handler and acceptance rule** — Queue usable and damaged returns by issue ID. Route damaged tools to unavailable custody. Loss and write-off require online approval.
- **Root source** — `src/app/app/t03-checkin/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts` and `src/app/api/v1/assets/[id]/loss/route.ts`.
- **Next screens** — T01 Asset register · T04 Maintenance. Return a usable tool to availability. Send damage directly to service.

### T04 Maintenance

`/app/t04-service` · Primary action **Save service result**

```text
Maintenance                              [Save service result]
────────────────────────────────────────────────────────
Top      Fault and provider
Main     costs
Summary  pass or retire decision
```

- **Fields and displayed data** — Tag, fault, provider?, service date, cost?, next due?, outcome.
- **Behavior** — Block issue during service. Restore only after pass or retire with reason. Preserve service history.
- **Interaction** — Disable checkout until pass. Show next service and retirement reason.
- **Phone** — Stack fault and provider above costs. Keep pass or retire decision reachable above the bottom action.
- **Service** — `POST /assets/{id}/service`
- **PostgreSQL** — `asset`, `movement`. Add `tool_service`.
- **Offline mode · Evidence** — Save the draft and evidence securely. Recheck live balances and ask the owner to confirm online before posting.
- **Handler and acceptance rule** — Capture photos and notes offline. Confirm a pass or retirement online. Service completion cannot return a tool that is still checked out.
- **Root source** — `src/app/app/t04-service/page.tsx`. Handler entry — `src/app/api/v1/assets/[id]/service/route.ts`.
- **Next screens** — T01 Asset register. Restore availability only after a pass or record authorized retirement.

## Acceptance and review

- [ ] **Workflow** — Send 500 kg, receive 450 equivalent and 30 scrap, document 10 loss. Block closure until 10 returns. Issue a drill, reject duplicate checkout, return damaged and restore after service.
- [ ] **Database** — Attempt closure before approval. Try issuing a serviced but unapproved tool. Reject duplicate checkout even if devices submit distinct IDs. Test that the same asset can return to use only after passing service.
- [ ] **Reconnect** — Record two returns against the same partial outward balance while disconnected. Accept the valid first submission and request reconciliation for excess. Verify two devices cannot each close the same tool issue.
- [ ] **Exit** — Provide R05 pending material, overdue custody and service state. Require material reconciliation and tool checkout uniqueness tests with distinct device IDs.

### Independent review prompt

```text
Review phase 08 as a product tester and backend reviewer. Read the actual diff
and run the app. Cover J01, J02, J03, T01, T02, T03, T04 at 1440, 1024 and 360 px.
Cross-check every route, validation, primary action and recovery state above.
Use two tenants and a non-owner database role. Probe only the isolated test fixtures.
Check that no reconnect creates a second official effect. For online-only actions
verify a disconnected attempt cannot produce a success state. Test a lost response.
Trace this failure scenario end to end.
Attempt closure before approval. Try issuing a serviced but unapproved tool. Reject duplicate checkout even if devices submit distinct IDs. Test that the same asset can return to use only after passing service.
Report screen ID, reproduction steps, actual result, expected result and evidence.
Fix defects, repeat the checks and explicitly identify untested behavior.
```

### npm verification

Use the root scripts once implemented. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:db` against the test environment. Use `npm run build` followed by `npm run test:e2e` on the built server. Run `npm run test:outbox` for shared queue regressions. The aggregate command `npm run verify` performs these checks in order. Never run schema changes during installation or build.

### Handoff prompt

Copy [the phase handoff](../shared/HANDOFF.md) to `development/handoffs/phase-08.md` and record observed evidence there. List the migration and build IDs, newly supported command versions, local storage upgrades, server and browser checks, deferred integrations and rollback steps. Record evidence in a working copy of [the acceptance register](../verification/ACCEPTANCE.csv) under development/. Never mark a row passed on the basis of this specification alone.

[Previous](07-Production-and-costing.md) · [Index](../START-HERE.md) · [Next](09-Reports-and-analytics.md)
