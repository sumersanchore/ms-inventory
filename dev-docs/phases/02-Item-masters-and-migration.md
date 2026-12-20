# Phase 02 Item masters and migration

[Previous](01-Foundation-and-onboarding.md) · [Index](../START-HERE.md) · [Next](03-Inventory-and-scanning.md)

**Outcome** — Let an owner move from a spreadsheet to a reconciled inventory with traceable source rows.

**Scope** — 12 screens · M01 · M02 · M03 · M04 · M05 · M06 · M07 · M08 · M09 · M10 · M11 · M12

[Requirements](../shared/PRODUCT.md) · [Engineering guide](../shared/ENGINEERING.md) · [Command and deployment rules](../shared/CONTRACTS.md) · [Test instructions](../verification/RUN.md)

[Advanced master prompt](../MASTER-PROMPT.md) · [Root npm scripts and recovery](../shared/NPM-ARCHITECTURE.md)

## Full-stack implementation prompt

Give a development agent the extracted folder, the repository and this entire file. Keep the implementation, review and handoff prompts separate so the reviewer sees actual changes.

```text
Implement phase 02 of one industrial inventory product. Work as a senior full-stack engineer.
Let an owner move from a spreadsheet to a reconciled inventory with traceable source rows.
Inspect the repository, previous phase handoff and tests first. Read START-HERE.md,
shared/CONTRACTS.md and ENGINEERING sections 2–9. Use the screen IDs below as stable
acceptance IDs. Compare existing code with the deliverables and implement missing work.

Use one Next.js application, one root package.json and one package-lock.json.
Use npm only. Install once at the project root with npm i. Run npm run dev for
the single local origin, npm run build for the full release and npm start to
serve it. No extra manifests or separate API processes. Keep public URLs stable.
Build the UI in src/app with src/features/catalog. Put the service code
under src/server/services/catalog and isolate SQL in server-side repositories.
Use typed contracts, parameterized PostgreSQL and the existing single-origin API.
Keep customer and staff access separate. No additional deployment or alternate datastore.
For every screen wire the primary action to its real handler or query. Support
loading, empty, keyboard, narrow screens, validation, conflict and recovery paths.
Implement the per-screen offline mode. Do not loosen a server check for a cached form.
Never use mock success as product behavior. Keep external providers in test mode.

Before coding, trace this example across the UI, API, database and local replica.
Import 100 rods at 14.8 kg each and ₹60/kg. Preview 1,480 kg and ₹88,800. Retry the batch without doubling balances.
Implement in small reversible changes. Exercise the transaction and failure paths.
Create the same SKU on another device. Confirm offline receipt remains blocked and can be relinked without discarding its captured measurements. Test variable-weight coils and whole-unit serial validation.
Run the phase checks, then earlier regression checks. Resolve failures within scope.
Deliver code, migration files, test evidence and a handoff using the supplied template.
Label missing integrations and deferred downstream checks precisely.
```

## Implementation order

1. **Entry conditions** — Use 01 identity, warehouse, sync and deployment. Use X01. Opening quantity is the first critical stock command. Build the shared server posting service here, then expand it in 03.
2. **Interface** — Implement item search and inline contact or SKU creation. Resume the interrupted form with its client UUID. For import, stage a preview that distinguishes skipped, new, conflicted and invalid rows. Display measured mass beside unit counts.
3. **Persistence** — Add categories, groups, attributes, item profiles, addresses, price tiers, reorder rules, import batches and row results. Normalize SKU and barcode uniqueness. Store one positive fixed factor or a measured-weight flag. Create item_cost only for physical stock and an empty tracking code only for ordinary untracked stock.
4. **Offline and sync** — Replicate item, unit, conversion, warehouse, barcode and permitted party fields. Write provisional creates first. Dependents reference their command IDs. Handle a normalized SKU collision by explicit owner selection and new replacement commands, preserving evidence. Large imports and opening approval are online.
5. **Verification** — Hand 03 an item, stock key, base unit, two warehouse locations, starting balances, registry of provisional IDs and an independently callable posting service.

### Source and release plan

| Concern | Location or check |
|---|---|
| Browser screens | `src/app/` pages listed below and `src/features/catalog/` |
| Shared components | `src/components/` and browser-safe hooks |
| HTTP and schemas | `src/app/api/v1/` and `src/validations/catalog/` |
| Business logic | `src/domain/catalog/` and server-only `src/server/services/catalog/` |
| Database | `src/server/repositories/catalog/` with `src/database/connection.ts` and versioned SQL in `src/database/migrations/` |
| Offline behavior | `src/offline/` for authorized device data, outbox and replay. Apply the mode assigned to each screen. |
| Test locations | `tests/unit/catalog/`, `tests/db/catalog/` and `tests/e2e/catalog/` |
| Release | Root `npm run verify` with an isolated database and browser. Test the same build via `npm start`. |

**Suggested build sequence** — M07 → M06 → M04 → M05 → M01 → M02 → M03 → M08 → M09 → M10 → M11 → M12. Keep the original IDs and URLs. A returning ID points to a detail state. Related screens are conditional destinations. Restore source filters on Back.

**Integration proof** — Import 100 rods at 14.8 kg and ₹60 per kg. The second submission must leave 1,480 kg worth ₹88,800. Support inline creation of a base unit while defining the item.

**Migration plan.** The 38-table baseline is applied once. Check the migration history before adding these relations or their equivalent columns and indexes: `attribute_def`, `brand`, `category`, `import_batch`, `import_row`, `item_profile`, `party_address`, `price_tier`, `reorder_rule`, `variant_group`. These are follow-on requirements. Create missing objects incrementally with scoped keys, indexes, security policies and migration tests. Reuse any implemented earlier.

## Contract example

`POST /api/v1/sync/push`

```json
{
  "deviceId": "$device",
  "generation": "$generation",
  "commands": [
    {
      "id": "$command",
      "type": "item.create.v1",
      "dependsOn": [],
      "data": {
        "id": "$item",
        "sku": "MS-20",
        "name": "MS bar 20 mm",
        "kind": "raw",
        "tracking": "none",
        "baseUnitId": "$kg",
        "barcode": "MS20001"
      }
    }
  ]
}
```

Substitute authorized fixture identifiers for $ tokens. Use open-period dates and real versions from test data. The server derives actor and tenant from the authenticated context. Send an idempotency key for an online mutation. For a queued command the immutable command ID serves this purpose.

**Expected result** — Return itemId and version. Only the item exists until opening or first receipt. A SKU conflict returns the existing permitted match, never an implicit merge.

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

### M01 Item

`/app/m01-item` · Primary action **Save item**

```text
Item                              [Save item]
────────────────────────────────────────────────────────
Top      Identity and SKU
Main     stock and tracking
Summary  optional specifications
```

- **Fields and displayed data** — Name, unique SKU, type, base unit, tracking mode, category?, brand?, barcode?, image?, drawing?
- **Behavior** — Types include raw, semi-finished, finished, resale, consumable, spare, packaging, scrap, tool and service. Lock base unit and tracking after first posting.
- **Interaction** — Reveal fields by type. Explain locked units with a link to posting history.
- **Phone** — Stack identity and sku above stock and tracking. Keep optional specifications reachable above the bottom action.
- **Service** — `item.create.v1`
- **PostgreSQL** — `item`, `stock_key`, `item_cost`, `barcode`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Create provisional SKU by UUID. Match normalized SKU and barcode on sync. Hold child transactions on collision. Edit existing items online with a version check.
- **Root source** — `src/app/app/m01-item/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — M02 Item purchasing and pricing · M06 Units and conversion · I01 Stock explorer. Create the SKU with a base unit, then add rates and conversions.

### M02 Item purchasing and pricing

`/app/m02-rates` · Primary action **Save rates**

```text
Item purchasing and pricing                              [Save rates]
────────────────────────────────────────────────────────
Top      Buy and sell tabs
Main     tax row
Summary  warehouse thresholds
```

- **Fields and displayed data** — Purchase cost?, selling rate?, preferred vendor?, tax code?, HSN/SAC?, reorder point and target per enabled location, lead days?, safety stock?
- **Behavior** — Target must exceed trigger. Missing rates prompt at trade entry. Show last purchase and current average cost separately.
- **Interaction** — Compare proposed price with last cost. Highlight target below minimum.
- **Phone** — Stack buy and sell tabs above tax row. Keep warehouse thresholds reachable above the bottom action.
- **Service** — `PUT /items/{id}/rates`
- **PostgreSQL** — `item`. Add `item_profile`, `reorder_rule`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Validate INR values and location thresholds. Bump item version when rates change. Existing invoice snapshots stay unchanged.
- **Root source** — `src/app/app/m02-rates/page.tsx`. Handler entry — `src/app/api/v1/items/[id]/rates/route.ts`.
- **Next screens** — M01 Item · I09 Replenishment. Return to the item with a clear reorder trigger and target.

### M03 Groups and variants

`/app/m03-variants` · Primary action **Create variants**

```text
Groups and variants                              [Create variants]
────────────────────────────────────────────────────────
Top      Attribute chips
Main     combination matrix
Summary  duplicate summary
```

- **Fields and displayed data** — Group name, attributes, values, SKU per combination.
- **Behavior** — Generate variants with independent balances. Reject duplicate combinations. Show group totals by compatible unit.
- **Interaction** — Uncheck impossible combinations. Preview SKU count before saving.
- **Phone** — Stack attribute chips above combination matrix. Keep duplicate summary reachable above the bottom action.
- **Service** — `POST /variants`
- **PostgreSQL** — `item`. Add `variant_group`, `item_profile`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Hash sorted attribute pairs into a stable variant signature. Preview missing units, duplicate names and limits. Generate the chosen combinations in one transaction.
- **Root source** — `src/app/app/m03-variants/page.tsx`. Handler entry — `src/app/api/v1/variants/route.ts`.
- **Next screens** — M01 Item. Generate selected combinations and open a new variant.

### M04 Categories and brands

`/app/m04-taxonomy` · Primary action **Save record**

```text
Categories and brands                              [Save record]
────────────────────────────────────────────────────────
Top      Category tree
Main     brand list
Summary  inline editor
```

- **Fields and displayed data** — Name, kind, parent for subcategory, active flag.
- **Behavior** — Prevent hierarchy loops. Archive referenced records. Block archive of items with stock or open obligations.
- **Interaction** — Show dependencies beside disabled Archive.
- **Phone** — Stack category tree above brand list. Keep inline editor reachable above the bottom action.
- **Service** — `PUT /catalog/nodes/{id}`
- **PostgreSQL** — `item`. Add `category`, `brand`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Check ancestor path and dependent records before a change. Archive referenced nodes and return the dependent item count.
- **Root source** — `src/app/app/m04-taxonomy/page.tsx`. Handler entry — `src/app/api/v1/catalog/nodes/[id]/route.ts`.
- **Next screens** — M05 Specifications · M01 Item. Assign custom specifications to a category or return to the item.

### M05 Specifications

`/app/m05-attributes` · Primary action **Apply fields**

```text
Specifications                              [Apply fields]
────────────────────────────────────────────────────────
Top      Category picker
Main     ordered field builder
Summary  sample item
```

- **Fields and displayed data** — Category, field label, type, unit?, allowed values?, required flag.
- **Behavior** — Support grade, diameter, length, model and drawing revision. Validate per category.
- **Interaction** — Offer move up and down buttons. Preview a 20 mm diameter field.
- **Phone** — Stack category picker above ordered field builder. Keep sample item reachable above the bottom action.
- **Service** — `PUT /categories/{id}/fields`
- **PostgreSQL** — `item`. Add `attribute_def`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Version the allowed values and validate sample attributes. Report nonconforming SKUs before enforcing a newly required field.
- **Root source** — `src/app/app/m05-attributes/page.tsx`. Handler entry — `src/app/api/v1/categories/[id]/fields/route.ts`.
- **Next screens** — M01 Item. Preview category-specific fields on the item form.

### M06 Units and conversion

`/app/m06-units` · Primary action **Save conversion**

```text
Units and conversion                              [Save conversion]
────────────────────────────────────────────────────────
Top      Base unit
Main     conversion equation
Summary  test calculator
```

- **Fields and displayed data** — Unit name, symbol, precision, item, alternate unit, fixed factor or measured mode.
- **Behavior** — One alternate equals factor × base. Store original input and factor on each line. Require actual kg for variable coils.
- **Interaction** — Toggle actual weight for coils. Display both purchased and stocked units.
- **Phone** — Stack base unit above conversion equation. Keep test calculator reachable above the bottom action.
- **Service** — `PUT /items/{id}/units`
- **PostgreSQL** — `unit`, `item_unit`, `item`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Reject conversion cycles and fractional serials. Bump the parent version. Freeze the base unit after movement. Historical lines retain their rates.
- **Root source** — `src/app/app/m06-units/page.tsx`. Handler entry — `src/app/api/v1/items/[id]/units/route.ts`.
- **Next screens** — M01 Item · M12 Opening balances. Test fixed conversion or actual weight before opening stock.

### M07 Warehouse and bin

`/app/m07-locations` · Primary action **Save location**

```text
Warehouse and bin                              [Save location]
────────────────────────────────────────────────────────
Top      Warehouse cards
Main     zone tree
Summary  bin inspector
```

- **Fields and displayed data** — Code, name, address, default flag, zone?, rack?, shelf?, bin code if enabled.
- **Behavior** — Unique bin within warehouse. Block closing until balances and pending transfers clear.
- **Interaction** — Show occupied bins and pending transfers before closing.
- **Phone** — Stack warehouse cards above zone tree. Keep bin inspector reachable above the bottom action.
- **Service** — `POST /locations`
- **PostgreSQL** — `warehouse`, `location`, `balance`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Generate a sellable location even without bins. Keep hold and transit distinct. Check subscription and open transfers before removing a warehouse.
- **Root source** — `src/app/app/m07-locations/page.tsx`. Handler entry — `src/app/api/v1/locations/route.ts`.
- **Next screens** — M12 Opening balances · I05 Transfer. Review the new warehouse or bin before opening or transferring stock.

### M08 Contacts

`/app/m08-parties` · Primary action **Save contact**

```text
Contacts                              [Save contact]
────────────────────────────────────────────────────────
Top      Role chips and identity
Main     addresses
Summary  terms and balances
```

- **Fields and displayed data** — Customer or supplier or both, display name, billing and delivery addresses?, GST status, GSTIN if registered, email?, phone?, credit days?, limit?
- **Behavior** — Warn on duplicate tax IDs and credit excess. Show open documents and balance by role.
- **Interaction** — Copy billing address to shipping. Offer existing party on duplicate.
- **Phone** — Stack role chips and identity above addresses. Keep terms and balances reachable above the bottom action.
- **Service** — `party.create.v1`
- **PostgreSQL** — `party`. Add `party_address`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Use provisional ID and explicit roles. Suggest tax ID matches without auto-merging. Restrict edits and credit terms to online review.
- **Root source** — `src/app/app/m08-parties/page.tsx`. Handler entry — `src/app/api/v1/sync/push/route.ts`.
- **Next screens** — P01 Purchase order · S02 Sales order. Return to the unsaved purchase or sale with the contact selected.

### M09 Price list

`/app/m09-prices` · Primary action **Publish list**

```text
Price list                              [Publish list]
────────────────────────────────────────────────────────
Top      Party scope and validity
Main     quantity tiers
Summary  test order
```

- **Fields and displayed data** — Name, customer or supplier scope, valid dates, item, unit, minimum quantity, rate.
- **Behavior** — Apply matching party price before default. Reject overlapping tiers with identical priority.
- **Interaction** — Highlight conflicting dates and show which price wins.
- **Phone** — Stack party scope and validity above quantity tiers. Keep test order reachable above the bottom action.
- **Service** — `POST /price-lists/publish`
- **PostgreSQL** — `party`, `item_unit`. Add `price_tier`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Reject overlapping equivalent tiers. Resolve valid party, date, unit and minimum quantity deterministically and snapshot the applied price.
- **Root source** — `src/app/app/m09-prices/page.tsx`. Handler entry — `src/app/api/v1/price-lists/publish/route.ts`.
- **Next screens** — M08 Contacts · S01 Quotation · P01 Purchase order. Check the winning quantity tier in a quotation or purchase.

### M10 Employee and department

`/app/m10-people` · Primary action **Save employee**

```text
Employee and department                              [Save employee]
────────────────────────────────────────────────────────
Top      Department filter
Main     employee list
Summary  outstanding tools
```

- **Fields and displayed data** — Employee ID, name, department, phone?, active flag.
- **Behavior** — Assign materials or tools. Block removal while tools remain outstanding.
- **Interaction** — Label as record only. Link open issues to T03.
- **Phone** — Stack department filter above employee list. Keep outstanding tools reachable above the bottom action.
- **Service** — `PUT /employees/{id}`
- **PostgreSQL** — `employee`, `checkout`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Keep staff records independent of the authentication directory. Disable only after all custody items return.
- **Root source** — `src/app/app/m10-people/page.tsx`. Handler entry — `src/app/api/v1/employees/[id]/route.ts`.
- **Next screens** — T02 Tool issue. Select an employee for custody without issuing a login.

### M11 Import wizard

`/app/m11-import` · Primary action **Import valid batch**

```text
Import wizard                              [Import valid batch]
────────────────────────────────────────────────────────
Top      Upload → map → validate → confirm
Main     sample rows
Summary  error file
```

- **Fields and displayed data** — Entity, CSV or XLSX, sheet, column mapping, duplicate policy, import key.
- **Behavior** — Template → preview → validate → confirm. Report row, column and fix. Skip or update masters explicitly. Never overwrite posted stock. Repeated import key returns original result.
- **Interaction** — Block unresolved rows until fixed or explicitly excluded. Preserve mapping on retry.
- **Phone** — Stack upload → map → validate → confirm above sample rows. Keep error file reachable above the bottom action.
- **Service** — `POST /imports`
- **PostgreSQL** — `job`. Add `import_batch`, `import_row`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Parse into staging with row and column diagnostics. Confirm against the reviewed file digest and mapping version. Return the original batch for a repeated key.
- **Root source** — `src/app/app/m11-import/page.tsx`. Handler entry — `src/app/api/v1/imports/route.ts`.
- **Next screens** — M12 Opening balances · M01 Item. Fix duplicate codes before confirming the opening batch.

### M12 Opening balances

`/app/m12-opening` · Primary action **Post opening**

```text
Opening balances                              [Post opening]
────────────────────────────────────────────────────────
Top      Cutover date
Main     location lines
Summary  stock and dues totals
```

- **Fields and displayed data** — Cutover date, S, unit cost, party and unpaid amount if importing dues separately.
- **Behavior** — Preview totals by warehouse and party. Post once per opening row. Reconcile before enabling live entries. Corrections use linked reversals.
- **Interaction** — Separate receivables and payables. Show a reconciliation checkbox and batch receipt.
- **Phone** — Stack cutover date above location lines. Keep stock and dues totals reachable above the bottom action.
- **Service** — `POST /openings`
- **PostgreSQL** — `document`, `doc_line`, `movement`, `balance`, `item_cost`, `open_amount`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Reconcile typed quantities, values and dues separately. Guard each opening row against replay. Correct with linked compensating records.
- **Root source** — `src/app/app/m12-opening/page.tsx`. Handler entry — `src/app/api/v1/openings/route.ts`.
- **Next screens** — I01 Stock explorer · I02 Ledger. Compare the opening quantity and value with the ledger.

## Acceptance and review

- [ ] **Workflow** — Import 100 rods at 14.8 kg each and ₹60/kg. Preview 1,480 kg and ₹88,800. Retry the batch without doubling balances.
- [ ] **Database** — Import a decimal kg item, a duplicate barcode and a broken unit. A rejected row produces no ledger legs. Post 100 rods at 14.8 kg and ₹60/kg once and reconcile ₹88,800. Verify the opening command can be replayed.
- [ ] **Reconnect** — Create the same SKU on another device. Confirm offline receipt remains blocked and can be relinked without discarding its captured measurements. Test variable-weight coils and whole-unit serial validation.
- [ ] **Exit** — Hand 03 an item, stock key, base unit, two warehouse locations, starting balances, registry of provisional IDs and an independently callable posting service.

### Independent review prompt

```text
Review phase 02 as a product tester and backend reviewer. Read the actual diff
and run the app. Cover M01, M02, M03, M04, M05, M06, M07, M08, M09, M10, M11, M12 at 1440, 1024 and 360 px.
Cross-check every route, validation, primary action and recovery state above.
Use two tenants and a non-owner database role. Probe only the isolated test fixtures.
Check that no reconnect creates a second official effect. For online-only actions
verify a disconnected attempt cannot produce a success state. Test a lost response.
Trace this failure scenario end to end.
Import a decimal kg item, a duplicate barcode and a broken unit. A rejected row produces no ledger legs. Post 100 rods at 14.8 kg and ₹60/kg once and reconcile ₹88,800. Verify the opening command can be replayed.
Report screen ID, reproduction steps, actual result, expected result and evidence.
Fix defects, repeat the checks and explicitly identify untested behavior.
```

### npm verification

Use the root scripts once implemented. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:db` against the test environment. Use `npm run build` followed by `npm run test:e2e` on the built server. Run `npm run test:outbox` for shared queue regressions. The aggregate command `npm run verify` performs these checks in order. Never run schema changes during installation or build.

### Handoff prompt

Copy [the phase handoff](../shared/HANDOFF.md) to `development/handoffs/phase-02.md` and record observed evidence there. List the migration and build IDs, newly supported command versions, local storage upgrades, server and browser checks, deferred integrations and rollback steps. Record evidence in a working copy of [the acceptance register](../verification/ACCEPTANCE.csv) under development/. Never mark a row passed on the basis of this specification alone.

[Previous](01-Foundation-and-onboarding.md) · [Index](../START-HERE.md) · [Next](03-Inventory-and-scanning.md)
