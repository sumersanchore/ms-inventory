# Phase 01 Foundation and onboarding

[Index](../START-HERE.md) · [Next](02-Item-masters-and-migration.md)

**Outcome** — Deliver a deployable app, authentication and offline boot before building transaction screens.

**Scope** — 6 screens · A01 · A02 · A03 · A04 · A05 · A06

[Requirements](../shared/PRODUCT.md) · [Engineering guide](../shared/ENGINEERING.md) · [Command and deployment rules](../shared/CONTRACTS.md) · [Test instructions](../verification/RUN.md)

[Advanced master prompt](../MASTER-PROMPT.md) · [Root npm scripts and recovery](../shared/NPM-ARCHITECTURE.md)

## Full-stack implementation prompt

Give a development agent the extracted folder, the repository and this entire file. Keep the implementation, review and handoff prompts separate so the reviewer sees actual changes.

```text
Implement phase 01 of one industrial inventory product. Work as a senior full-stack engineer.
Deliver a deployable app, authentication and offline boot before building transaction screens.
Inspect the repository, previous phase handoff and tests first. Read START-HERE.md,
shared/CONTRACTS.md and ENGINEERING sections 2–9. Use the screen IDs below as stable
acceptance IDs. Compare existing code with the deliverables and implement missing work.

Use one Next.js application, one root package.json and one package-lock.json.
Use npm only. Install once at the project root with npm i. Run npm run dev for
the single local origin, npm run build for the full release and npm start to
serve it. No extra manifests or separate API processes. Keep public URLs stable.
Build the UI in src/app with src/features/identity. Put the service code
under src/server/services/identity and isolate SQL in server-side repositories.
Use typed contracts, parameterized PostgreSQL and the existing single-origin API.
Keep customer and staff access separate. No additional deployment or alternate datastore.
For every screen wire the primary action to its real handler or query. Support
loading, empty, keyboard, narrow screens, validation, conflict and recovery paths.
Implement the per-screen offline mode. Do not loosen a server check for a cached form.
Never use mock success as product behavior. Keep external providers in test mode.

Before coding, trace this example across the UI, API, database and local replica.
Sign up → finish setup → create a warehouse → skip import → Receive purchase. Refresh midway and resume without duplicating the company.
Implement in small reversible changes. Exercise the transaction and failure paths.
Cold-start offline after enrollment, deny a revoked vault on next contact and confirm that a disconnected browser without a baseline cannot enter the dashboard. Test an expired unlock lease separately.
Run the phase checks, then earlier regression checks. Resolve failures within scope.
Deliver code, migration files, test evidence and a handoff using the supplied template.
Label missing integrations and deferred downstream checks precisely.
```

## Implementation order

1. **Entry conditions** — Audit the current source and npm scripts. Recover missing active routes, initial tenant grants, app-role tests and offline endpoints. Follow the existing-project recovery instructions before adding new source files. Establish a single root Next.js app and one Node image. Load the baseline SQL once in a disposable database. Do not turn on customer transactions until the posting gates exist.
2. **Interface** — Render the A04 checklist from business state and safe settings. Add a Sync centre, accessible status indicator and an offline readiness check. Guard /staff separately even though the console arrives in 10.
3. **Persistence** — Add identity-provider binding, idempotent setup key, typed business settings and a device lease keyed by company, device and epoch. Use a separate bootstrap privilege only for provisioning. In one transaction create company, subscription, stream, setup preferences and default sellable location. Fail on missing role grants or tenant context.
4. **Offline and sync** — Implement hello, device enrollment, chunked snapshot, push, receipt lookup and pull on the same origin. The first baseline contains the authorized settings and locations. Publish invalidations for each new owner-visible record. Require a verified shell manifest and local read-back before enabling offline mode.
5. **Verification** — The Home shortcut can retain its unsent destination until phases 03–05. The shell must already expose the server-confirmed versus pending distinction. No separate API server.

### Source and release plan

| Concern | Location or check |
|---|---|
| Browser screens | `src/app/` pages listed below and `src/features/identity/` |
| Shared components | `src/components/` and browser-safe hooks |
| HTTP and schemas | `src/app/api/v1/` and `src/validations/identity/` |
| Business logic | `src/domain/identity/` and server-only `src/server/services/identity/` |
| Database | `src/server/repositories/identity/` with `src/database/connection.ts` and versioned SQL in `src/database/migrations/` |
| Offline behavior | `src/offline/` for authorized device data, outbox and replay. Apply the mode assigned to each screen. |
| Test locations | `tests/unit/identity/`, `tests/db/identity/` and `tests/e2e/identity/` |
| Release | Root `npm run verify` with an isolated database and browser. Test the same build via `npm start`. |

**Suggested build sequence** — A01 → A02 → A03 → A04 → A05 → A06. Keep the original IDs and URLs. A returning ID points to a detail state. Related screens are conditional destinations. Restore source filters on Back.

**Integration proof** — Complete enrollment, refresh halfway through setup and resume without duplicating a company. Show offline readiness only after the shell and first snapshot pass a read-back.

**Migration plan.** The 38-table baseline is applied once. Check the migration history before adding these relations or their equivalent columns and indexes: `company_settings`. These are follow-on requirements. Create missing objects incrementally with scoped keys, indexes, security policies and migration tests. Reuse any implemented earlier.

## Contract example

`POST /api/v1/onboarding/company`

```json
{
  "setupId": "$setup",
  "legalName": "Asha Engineering",
  "state": "KA",
  "address": "14 Industrial Road",
  "pin": "560001",
  "taxStatus": "unregistered",
  "fiscalStart": "04-01",
  "warehouseCode": "MAIN"
}
```

Substitute authorized fixture identifiers for $ tokens. Use open-period dates and real versions from test data. The server derives actor and tenant from the authenticated context. Send an idempotency key for an online mutation. For a queued command the immutable command ID serves this purpose.

**Expected result** — Return companyId, warehouseId and setupVersion. Retrying the setup ID for this verified account returns the same company. No customer record exists before authentication.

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

### A01 Register

`/auth/a01-join` · Primary action **Create account**

```text
Register                              [Create account]
────────────────────────────────────────────────────────
Top      Centered form
Main     consent and privacy
Summary  verification code
```

- **Fields and displayed data** — Owner name, email, password, terms acceptance, phone?
- **Behavior** — Verify email with expiring code. Resume incomplete setup without a second company.
- **Interaction** — Show resend timer and Change email. Keep phone under More.
- **Phone** — Stack centered form above consent and privacy. Keep verification code reachable above the bottom action.
- **Service** — `POST /auth/register`
- **PostgreSQL** — `principal`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Accept the terms version with the identity provider. Verify the email before creating a company. Never log a password or disclose account existence.
- **Root source** — `src/app/auth/a01-join/page.tsx`. Handler entry — `src/app/api/v1/auth/register/route.ts`.
- **Next screens** — A03 Business setup. Verify an email and resume company setup. Returning owners use A02.

### A02 Sign in and recovery

`/auth/a02-access` · Primary action **Sign in**

```text
Sign in and recovery                              [Sign in]
────────────────────────────────────────────────────────
Top      Email and password
Main     factor challenge
Summary  recovery link
```

- **Fields and displayed data** — Email, password, second factor if enabled, recovery code or reset token.
- **Behavior** — Rate limit failures. Expire reset links after use and revoke prior sessions on reset.
- **Interaction** — Generic failure text. Return to requested route after verification.
- **Phone** — Stack email and password above factor challenge. Keep recovery link reachable above the bottom action.
- **Service** — `POST /auth/session`
- **PostgreSQL** — `principal`, `device`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Throttle recovery and factor attempts. Rotate session on verification. Offer offline unlock only for a previously enrolled vault with a valid lease.
- **Root source** — `src/app/auth/a02-access/page.tsx`. Handler entry — `src/app/api/v1/auth/session/route.ts`.
- **Next screens** — A05 Home · A03 Business setup. Restore the requested screen after sign-in or resume unfinished setup.

### A03 Business setup

`/app/a03-setup` · Primary action **Save company**

```text
Business setup                              [Save company]
────────────────────────────────────────────────────────
Top      Company identity
Main     tax status
Summary  primary warehouse preview
```

- **Fields and displayed data** — Legal name, state, address, PIN, tax status, GSTIN if registered, fiscal start, logo?
- **Behavior** — Default INR and India time. Validate registration format and state. Create primary warehouse.
- **Interaction** — Hide GSTIN until registered. Explain state mismatch inline.
- **Phone** — Stack company identity above tax status. Keep primary warehouse preview reachable above the bottom action.
- **Service** — `POST /onboarding/company`
- **PostgreSQL** — `company`, `stream`, `subscription`, `warehouse`, `location`. Add `company_settings`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Deduplicate the setup submission by verified identity and setup ID. Create defaults and return the existing company if the response was lost.
- **Root source** — `src/app/app/a03-setup/page.tsx`. Handler entry — `src/app/api/v1/onboarding/company/route.ts`.
- **Next screens** — A04 Setup checklist. Confirm the company and default warehouse together.

### A04 Setup checklist

`/app/a04-checklist` · Primary action **Continue setup**

```text
Setup checklist                              [Continue setup]
────────────────────────────────────────────────────────
Top      Progress rail
Main     next task
Summary  completed steps
```

- **Fields and displayed data** — Industry, enabled modules, opening date, import or manual choice.
- **Behavior** — Guide through units → items → opening stock → first movement. Allow skip and resume.
- **Interaction** — Show manual and spreadsheet options together. Skipped tasks remain on Home.
- **Phone** — Stack progress rail above next task. Keep completed steps reachable above the bottom action.
- **Service** — `PATCH /onboarding/checklist`
- **PostgreSQL** — `company`. Add `company_settings`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Derive completed tasks from records. Store explicit skips against the settings version so an old tab cannot undo progress.
- **Root source** — `src/app/app/a04-checklist/page.tsx`. Handler entry — `src/app/api/v1/onboarding/checklist/route.ts`.
- **Next screens** — M11 Import wizard · M01 Item · A05 Home. Offer spreadsheet import, manual start or a resumable skip.

### A05 Home

`/app/a05-overview` · Primary action **Receive purchase**

```text
Home                              [Receive purchase]
────────────────────────────────────────────────────────
Top      Receive · Sell · Issue
Main     four balance tiles
Summary  action queue and movement trend
```

- **Fields and displayed data** — Period?, warehouse?, item group?
- **Behavior** — Show stock value, WIP, shortages, overdue orders, vendor custody, tool dues and today’s movements. Tap any card for underlying rows.
- **Interaction** — Tap shortages to open I09. Separate instant stock from period activity.
- **Phone** — Stack receive · sell · issue above four balance tiles. Keep action queue and movement trend reachable above the bottom action.
- **Service** — `GET /dashboard`
- **PostgreSQL** — `balance`, `stock_key`, `document`, `item_cost`.
- **Offline mode · Cached** — Read a dated, scoped snapshot offline. Fetch fresh data and authorize any mutations online.
- **Handler and acceptance rule** — Return the warehouse, as-of time, KPI definition and drill-through filters. Keep cached and pending quantities visually separate.
- **Root source** — `src/app/app/a05-overview/page.tsx`. Handler entry — `src/app/api/v1/dashboard/route.ts`.
- **Next screens** — A06 Quick entry · I09 Replenishment · R01 Report centre. Prioritize receive, sell and issue. Open shortages or reports in the same scope.

### A06 Quick entry

`/app/a06-quick` · Primary action **Review entry**

```text
Quick entry                              [Review entry]
────────────────────────────────────────────────────────
Top      Purpose chips
Main     scanner and editable lines
Summary  before → after
```

- **Fields and displayed data** — Purpose, scan or search, S, party for trade, cost or rate for trade.
- **Behavior** — Route to receipt, sale, internal issue or return. Show the movement type before posting.
- **Interaction** — Receive opens P02, sale S05 + S06, issue I04. Ask for source before returns.
- **Phone** — Stack purpose chips above scanner and editable lines. Keep before → after reachable above the bottom action.
- **Service** — `Dispatch by purpose`
- **PostgreSQL** — `command_receipt`, `document`.
- **Offline mode · Queue** — Save to encrypted IndexedDB on an enrolled device. Mark pending and push when online. Wait for the official result.
- **Handler and acceptance rule** — Route eligible activity into the target handler once. Preserve the draft while its destination is unavailable. Offline Sell now queues only the proposed dispatch with a linked invoice draft for online review.
- **Root source** — `src/app/app/a06-quick/page.tsx`. Handler entry — Purpose router to P02, I03, I04 or S05.
- **Next screens** — P02 Goods receipt (GRN) · I03 Other receipt · I04 Internal issue and return · S05 Dispatch and challan. Route by purpose. A supplier receipt and a non-trade receipt follow different paths.

## Acceptance and review

- [ ] **Workflow** — Sign up → finish setup → create a warehouse → skip import → Receive purchase. Refresh midway and resume without duplicating the company.
- [ ] **Database** — Throw halfway through provisioning. Verify that retry yields exactly one default warehouse and no orphaned stream. Check another tenant ID on all setup URLs.
- [ ] **Reconnect** — Cold-start offline after enrollment, deny a revoked vault on next contact and confirm that a disconnected browser without a baseline cannot enter the dashboard. Test an expired unlock lease separately.
- [ ] **Exit** — The Home shortcut can retain its unsent destination until phases 03–05. The shell must already expose the server-confirmed versus pending distinction. No separate API server.

### Independent review prompt

```text
Review phase 01 as a product tester and backend reviewer. Read the actual diff
and run the app. Cover A01, A02, A03, A04, A05, A06 at 1440, 1024 and 360 px.
Cross-check every route, validation, primary action and recovery state above.
Use two tenants and a non-owner database role. Probe only the isolated test fixtures.
Check that no reconnect creates a second official effect. For online-only actions
verify a disconnected attempt cannot produce a success state. Test a lost response.
Trace this failure scenario end to end.
Throw halfway through provisioning. Verify that retry yields exactly one default warehouse and no orphaned stream. Check another tenant ID on all setup URLs.
Report screen ID, reproduction steps, actual result, expected result and evidence.
Fix defects, repeat the checks and explicitly identify untested behavior.
```

### npm verification

Use the root scripts once implemented. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:db` against the test environment. Use `npm run build` followed by `npm run test:e2e` on the built server. Run `npm run test:outbox` for shared queue regressions. The aggregate command `npm run verify` performs these checks in order. Never run schema changes during installation or build.

### Handoff prompt

Copy [the phase handoff](../shared/HANDOFF.md) to `development/handoffs/phase-01.md` and record observed evidence there. List the migration and build IDs, newly supported command versions, local storage upgrades, server and browser checks, deferred integrations and rollback steps. Record evidence in a working copy of [the acceptance register](../verification/ACCEPTANCE.csv) under development/. Never mark a row passed on the basis of this specification alone.

[Index](../START-HERE.md) · [Next](02-Item-masters-and-migration.md)
