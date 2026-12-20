# Phase 10 Settings billing and platform operations

[Previous](09-Reports-and-analytics.md) · [Index](../START-HERE.md)

**Outcome** — Ship the owner preferences, subscriptions, support and isolated staff controls in the same release.

**Scope** — 14 screens · C01 · C02 · C03 · C04 · C05 · C06 · C07 · C08 · C09 · O01 · O02 · O03 · O04 · O05

[Requirements](../shared/PRODUCT.md) · [Engineering guide](../shared/ENGINEERING.md) · [Command and deployment rules](../shared/CONTRACTS.md) · [Test instructions](../verification/RUN.md)

[Advanced master prompt](../MASTER-PROMPT.md) · [Root npm scripts and recovery](../shared/NPM-ARCHITECTURE.md)

## Full-stack implementation prompt

Give a development agent the extracted folder, the repository and this entire file. Keep the implementation, review and handoff prompts separate so the reviewer sees actual changes.

```text
Implement phase 10 of one industrial inventory product. Work as a senior full-stack engineer.
Ship the owner preferences, subscriptions, support and isolated staff controls in the same release.
Inspect the repository, previous phase handoff and tests first. Read START-HERE.md,
shared/CONTRACTS.md and ENGINEERING sections 2–9. Use the screen IDs below as stable
acceptance IDs. Compare existing code with the deliverables and implement missing work.

Use one Next.js application, one root package.json and one package-lock.json.
Use npm only. Install once at the project root with npm i. Run npm run dev for
the single local origin, npm run build for the full release and npm start to
serve it. No extra manifests or separate API processes. Keep public URLs stable.
Build the UI in src/app with src/features/operations. Put the service code
under src/server/services/operations and isolate SQL in server-side repositories.
Use typed contracts, parameterized PostgreSQL and the existing single-origin API.
Keep customer and staff access separate. No additional deployment or alternate datastore.
For every screen wire the primary action to its real handler or query. Support
loading, empty, keyboard, narrow screens, validation, conflict and recovery paths.
Implement the per-screen offline mode. Do not loosen a server check for a cached form.
Never use mock success as product behavior. Keep external providers in test mode.

Before coding, trace this example across the UI, API, database and local replica.
Simulate trial expiry, grace after paid renewal failure and two identical successful callbacks. Restore access once. Revoke support during an open ticket and verify immediate denial.
Implement in small reversible changes. Exercise the transaction and failure paths.
Revoke an offline device during queued work. Test recovery without permission escalation. Roll out a service worker update while pending commands exist. Verify old envelopes can replay after a compatible upgrade and remain paused after an incompatible upgrade.
Run the phase checks, then earlier regression checks. Resolve failures within scope.
Deliver code, migration files, test evidence and a handoff using the supplied template.
Label missing integrations and deferred downstream checks precisely.
```

## Implementation order

1. **Entry conditions** — Require the 01 session architecture and all earlier feature flags. Recheck previous integration tests, X10, all D cases and the single deployment runbook. Owner access and basic entitlements must already exist before this phase.
2. **Interface** — Build customer and staff guards independently. Show usage at 80% and 100%, consent expiry, renewal failures and the seven-day paid grace proposal. No staff route may load from the offline shell or private cache.
3. **Persistence** — Add customer rule delivery, tax version, numbering, security transfer, legal hold and export records. Use a separate restricted control schema for staff, tickets, offers and grants. Make verified provider events idempotent. Reconcile authoritative plan state before changing write access or device epoch.
4. **Offline and sync** — Keep auth, payments, consent, account transfer, staff and export controls online. Cache only approved non-sensitive preferences. Pause outstanding entries on eligibility failure. Revalidate device, rules and tax data before resuming. A successor never inherits the former owner's pending queue automatically.
5. **Verification** — Deliver one image digest, release and rollback evidence, scoped role checks, backup and restore evidence, synchronized stock reconciliations, supported browser matrix and remaining constraints. Never describe unimplemented integrations as live.

### Source and release plan

| Concern | Location or check |
|---|---|
| Browser screens | `src/app/` pages listed below and `src/features/operations/` |
| Shared components | `src/components/` and browser-safe hooks |
| HTTP and schemas | `src/app/api/v1/` and `src/validations/operations/` |
| Business logic | `src/domain/operations/` and server-only `src/server/services/operations/` |
| Database | `src/server/repositories/operations/` with `src/database/connection.ts` and versioned SQL in `src/database/migrations/` |
| Offline behavior | `src/offline/` for authorized device data, outbox and replay. Apply the mode assigned to each screen. |
| Test locations | `tests/unit/operations/`, `tests/db/operations/` and `tests/e2e/operations/` |
| Release | Root `npm run verify` with an isolated database and browser. Test the same build via `npm start`. |

**Suggested build sequence** — C03 → C04 → C05 → C01 → C02 → C06 → C07 → C08 → C09 → O01 → O02 → O03 → O04 → O05. Keep the original IDs and URLs. A returning ID points to a detail state. Related screens are conditional destinations. Restore source filters on Back.

**Integration proof** — Replay a renewal callback without a second extension. Revoke a support grant during use. Confirm staff screens cannot open from customer sessions or offline caches.

**Migration plan.** The 38-table baseline is applied once. Check the migration history before adding these relations or their equivalent columns and indexes: `company_settings`, `count_scope`, `export_job`, `invoice_series`, `notification_delivery`, `notification_rule`, `offer`, `owner_transfer`, `retention_hold`, `staff_audit`, `staff_identity`, `support_grant`, `tax_code_version`, `ticket`. These are follow-on requirements. Create missing objects incrementally with scoped keys, indexes, security policies and migration tests. Reuse any implemented earlier.

## Contract example

`POST /api/v1/billing/checkout`

```json
{
  "cycle": "annual",
  "offerCode": "PILOT",
  "renewalConsent": true,
  "planVersion": "india-pilot-v1"
}
```

Substitute authorized fixture identifiers for $ tokens. Use open-period dates and real versions from test data. The server derives actor and tenant from the authenticated context. Send an idempotency key for an online mutation. For a queued command the immutable command ID serves this purpose.

**Expected result** — Use the server price and provider session. Return checkout reference only. A verified callback reconciles the paid term once, independent of return-page refreshes.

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

### C01 Notifications

`/app/c01-alerts` · Primary action **Save alert**

```text
Notifications                              [Save alert]
────────────────────────────────────────────────────────
Top      Event list
Main     threshold editor
Summary  channel preview
```

- **Fields and displayed data** — Event, threshold or lead days, channel, recipient, frequency.
- **Behavior** — In-app and verified email for low stock, expiry, overdue jobs, tools, payments and renewal. Deduplicate until resolved. Link to action.
- **Interaction** — Show last sent and resolved state. Verify email before enabling.
- **Phone** — Stack event list above threshold editor. Keep channel preview reachable above the bottom action.
- **Service** — `PUT /settings/alerts`
- **PostgreSQL** — `job`. Add `notification_rule`, `notification_delivery`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Require a verified target. Use a unique rule, episode and channel key so retries are safe. Reset episode only after the condition clears.
- **Root source** — `src/app/app/c01-alerts/page.tsx`. Handler entry — `src/app/api/v1/settings/alerts/route.ts`.
- **Next screens** — C02 Automation · A05 Home. Test a verified notification and open its business source.

### C02 Automation

`/app/c02-rules` · Primary action **Enable rule**

```text
Automation                              [Enable rule]
────────────────────────────────────────────────────────
Top      When → If → Then builder
Main     sample match
Summary  run history
```

- **Fields and displayed data** — Trigger, condition, action, enabled flag.
- **Behavior** — Allow reminders and draft replenishment only. Show last execution and retry errors. No unattended stock edits.
- **Interaction** — Preview draft only. Hide automatic posting actions.
- **Phone** — Stack when → if → then builder above sample match. Keep run history reachable above the bottom action.
- **Service** — `PUT /settings/automation`
- **PostgreSQL** — `job`, `audit_event`. Add `notification_rule`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Allow only explicit triggers and reminder or draft actions. Preview sample inputs and stop rules from writing stock.
- **Root source** — `src/app/app/c02-rules/page.tsx`. Handler entry — `src/app/api/v1/settings/automation/route.ts`.
- **Next screens** — C01 Notifications. Preview a reminder or draft action. No unattended stock posting.

### C03 Company and tax

`/app/c03-tax` · Primary action **Save tax profile**

```text
Company and tax                              [Save tax profile]
────────────────────────────────────────────────────────
Top      Registration summary
Main     dated rates
Summary  local and interstate previews
```

- **Fields and displayed data** — Business setup fields, tax codes, effective dates, rates, inclusive flag, registration details.
- **Behavior** — Preserve historical snapshots. Preview local and interstate examples. Block tax invoice if required fields missing.
- **Interaction** — Validate sample invoices before activation. Preserve historical snapshots.
- **Phone** — Stack registration summary above dated rates. Keep local and interstate previews reachable above the bottom action.
- **Service** — `PUT /settings/tax`
- **PostgreSQL** — `company`. Add `company_settings`, `tax_code_version`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Validate registration and effective dates, preview both tax modes and retain earlier snapshots. Flag affected pending documents for review.
- **Root source** — `src/app/app/c03-tax/page.tsx`. Handler entry — `src/app/api/v1/settings/tax/route.ts`.
- **Next screens** — C04 Document settings. Check registration and tax examples before previewing the invoice.

### C04 Document settings

`/app/c04-templates` · Primary action **Save template**

```text
Document settings                              [Save template]
────────────────────────────────────────────────────────
Top      Document picker
Main     numbering and branding
Summary  paper preview
```

- **Fields and displayed data** — Document kind, fiscal prefix, next sequence, logo?, signature?, terms?, paper size.
- **Behavior** — Preview A4 and compact PDF. Prevent number reuse. Mark drafts and reversals clearly.
- **Interaction** — Detect duplicate prefixes and numbers. Watermark draft previews.
- **Phone** — Stack document picker above numbering and branding. Keep paper preview reachable above the bottom action.
- **Service** — `PUT /settings/documents`
- **PostgreSQL** — `doc_counter`. Add `invoice_series`, `company_settings`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Reserve one fiscal sequence per series. Prevent collisions across prefixes and preserve prior printed snapshots.
- **Root source** — `src/app/app/c04-templates/page.tsx`. Handler entry — `src/app/api/v1/settings/documents/route.ts`.
- **Next screens** — S06 Invoice. Preview numbering and print layout without consuming a live number.

### C05 Inventory settings

`/app/c05-preferences` · Primary action **Apply changes**

```text
Inventory settings                              [Apply changes]
────────────────────────────────────────────────────────
Top      Module toggles
Main     warehouse defaults
Summary  period lock
```

- **Fields and displayed data** — Module flags, bins, inspection default, expiry rules, count precision, period lock date.
- **Behavior** — Block disabling features with open transactions. Reopening a locked period requires reauthentication and reason.
- **Interaction** — Show blocking documents and reauthentication on reopening.
- **Phone** — Stack module toggles above warehouse defaults. Keep period lock reachable above the bottom action.
- **Service** — `PUT /settings/inventory`
- **PostgreSQL** — `company`. Add `company_settings`, `count_scope`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Check active counts, unfulfilled documents and local queue warnings. Revalidate old offline work against locks at sync.
- **Root source** — `src/app/app/c05-preferences/page.tsx`. Handler entry — `src/app/api/v1/settings/inventory/route.ts`.
- **Next screens** — A05 Home · I07 Physical count. Resolve counts and open obligations before changing inventory rules.

### C06 Account security

`/app/c06-security` · Primary action **Review security**

```text
Account security                              [Review security]
────────────────────────────────────────────────────────
Top      Identity and MFA
Main     device list
Summary  transfer wizard
```

- **Fields and displayed data** — Owner identity, MFA, recovery codes, session list, new owner email for transfer.
- **Behavior** — Verify current owner and successor. Switch access atomically, revoke old sessions and log event. Never create a second active admin.
- **Interaction** — Verify successor before switching owner. Revoke old sessions and show recovery options.
- **Phone** — Stack identity and mfa above device list. Keep transfer wizard reachable above the bottom action.
- **Service** — `POST /security/transfer`
- **PostgreSQL** — `principal`, `company`, `device`. Add `owner_transfer`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Require fresh MFA and successor verification. Transfer ownership once, increment access epoch, revoke old sessions and review pending data separately.
- **Root source** — `src/app/app/c06-security/page.tsx`. Handler entry — `src/app/api/v1/security/transfer/route.ts`.
- **Next screens** — A02 Sign in and recovery. Verify the successor and revoke earlier owner sessions after transfer.

### C07 Plan and checkout

`/app/c07-checkout` · Primary action **Continue to payment**

```text
Plan and checkout                              [Continue to payment]
────────────────────────────────────────────────────────
Top      Single plan and cycle
Main     usage meters
Summary  total and renewal
```

- **Fields and displayed data** — Cycle, billing details, coupon?, tax, payment method via provider, renewal consent.
- **Behavior** — Show usage, total, renewal date and receipt history. Activate only after verified provider confirmation. Offer retry, cancel at term and reactivate.
- **Interaction** — Show pending verification, failed retry and receipts. Keep export accessible at expiry.
- **Phone** — Stack single plan and cycle above usage meters. Keep total and renewal reachable above the bottom action.
- **Service** — `POST /billing/checkout`
- **PostgreSQL** — `subscription`, `payment_event`, `company`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Verify amount, currency, offer and organization. Use verified callbacks and provider reconciliation to derive write access. Do not trust a redirect.
- **Root source** — `src/app/app/c07-checkout/page.tsx`. Handler entry — `src/app/api/v1/billing/checkout/route.ts`.
- **Next screens** — A05 Home · C08 Data and audit. Reconcile provider confirmation before enabling writes. Preserve export access.

### C08 Data and audit

`/app/c08-audit` · Primary action **Export data**

```text
Data and audit                              [Export data]
────────────────────────────────────────────────────────
Top      Activity filters
Main     change comparison
Summary  export and deletion section
```

- **Fields and displayed data** — Entity, period, format, actor?, action?, source ID?, deletion request?
- **Behavior** — Export CSV/XLSX and files. Show before and after, reason and timestamp. Confirm deletion with reauthentication and disclose retention date.
- **Interaction** — Separate destructive actions. Require typed confirmation and show retention date.
- **Phone** — Stack activity filters above change comparison. Keep export and deletion section reachable above the bottom action.
- **Service** — `POST /data/exports`
- **PostgreSQL** — `audit_event`. Add `export_job`, `retention_hold`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Use a scoped export manifest with short-lived access. Require reauthentication and a separate audited retention check for deletion requests.
- **Root source** — `src/app/app/c08-audit/page.tsx`. Handler entry — `src/app/api/v1/data/exports/route.ts`.
- **Next screens** — C09 Help and support. Review the export audit entry and raise support if needed.

### C09 Help and support

`/app/c09-help` · Primary action **Submit ticket**

```text
Help and support                              [Submit ticket]
────────────────────────────────────────────────────────
Top      Topic and message
Main     attachments
Summary  time-limited consent
```

- **Fields and displayed data** — Subject, category, description, files?, temporary access consent?
- **Behavior** — Track ticket, replies and resolution. Show scope and expiry for support access. Owner can revoke immediately.
- **Interaction** — Consent off by default. Show access expiry and Revoke in ticket detail.
- **Phone** — Stack topic and message above attachments. Keep time-limited consent reachable above the bottom action.
- **Service** — `POST /support/tickets`
- **PostgreSQL** — `file_ref`. Add `ticket`, `support_grant`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Use scope-limited support consent, off by default. Verify ownership of evidence and provide immediate revocation.
- **Root source** — `src/app/app/c09-help/page.tsx`. Handler entry — `src/app/api/v1/support/tickets/route.ts`.
- **Next screens** — C09 current detail. View ticket history and revoke diagnostic access immediately.

### O01 Overview and companies

`/staff/o01-companies` · Primary action **Inspect company**

```text
Overview and companies                              [Inspect company]
────────────────────────────────────────────────────────
Top      Staff KPI strip
Main     tenant list
Summary  metadata drawer
```

- **Fields and displayed data** — Period, company ID?, plan status?, usage band?
- **Behavior** — Show trial conversion, active accounts, churn, recurring revenue, storage and failures. Company detail defaults to metadata only.
- **Interaction** — Display aggregates only. Block access to another tenant’s records.
- **Phone** — Stack staff kpi strip above tenant list. Keep metadata drawer reachable above the bottom action.
- **Service** — `GET /staff/companies`
- **PostgreSQL** — `subscription`. Add `staff_identity`, `staff_audit`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Require staff MFA and metadata-only access via a restricted control-plane projection. Never expose the owner vault in staff sessions.
- **Root source** — `src/app/staff/o01-companies/page.tsx`. Handler entry — `src/app/api/v1/staff/companies/route.ts`.
- **Next screens** — O02 Subscription operations · O04 Support desk. Inspect authorized company metadata before support or billing review.

### O02 Subscription operations

`/staff/o02-billing` · Primary action **Reconcile event**

```text
Subscription operations                              [Reconcile event]
────────────────────────────────────────────────────────
Top      Provider event lookup
Main     reconciliation timeline
Summary  reason drawer
```

- **Fields and displayed data** — Company, provider reference, event ID, status, amount, reason for manual change.
- **Behavior** — Reconcile payment events, retry sync, record authorized refund and audit changes. Never edit customer inventory.
- **Interaction** — Disable replay for settled events. Preview refund and require authorization.
- **Phone** — Stack provider event lookup above reconciliation timeline. Keep reason drawer reachable above the bottom action.
- **Service** — `POST /staff/events/{id}/reconcile`
- **PostgreSQL** — `payment_event`, `subscription`. Add `staff_audit`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Check staff scope and provider state. Replaying a settled event must return the existing result without another refund or entitlement.
- **Root source** — `src/app/staff/o02-billing/page.tsx`. Handler entry — `src/app/api/v1/staff/events/[id]/reconcile/route.ts`.
- **Next screens** — O01 Overview and companies · O05 Health and audit. Check verified provider state and audit the reconciliation.

### O03 Offers

`/staff/o03-coupons` · Primary action **Publish offer**

```text
Offers                              [Publish offer]
────────────────────────────────────────────────────────
Top      Code and eligibility
Main     dates and limits
Summary  checkout simulator
```

- **Fields and displayed data** — Code, discount, eligibility, start, end, redemption cap.
- **Behavior** — Validate scope and expiry at checkout. Prevent reuse beyond limit. Preserve applied terms.
- **Interaction** — Show expired and exhausted states. Keep previous order terms unchanged.
- **Phone** — Stack code and eligibility above dates and limits. Keep checkout simulator reachable above the bottom action.
- **Service** — `POST /staff/offers`
- **PostgreSQL** — No baseline relation required. Add `offer`, `staff_audit`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Validate eligibility and expiration at server time. Lock redemption cap and maintain applied price history.
- **Root source** — `src/app/staff/o03-coupons/page.tsx`. Handler entry — `src/app/api/v1/staff/offers/route.ts`.
- **Next screens** — O01 Overview and companies. Validate offer limits and inspect the effective subscription terms.

### O04 Support desk

`/staff/o04-support` · Primary action **Reply to ticket**

```text
Support desk                              [Reply to ticket]
────────────────────────────────────────────────────────
Top      Queue
Main     conversation
Summary  consent banner and countdown
```

- **Fields and displayed data** — Ticket, assignee, status, reply, consent scope and expiry.
- **Behavior** — Use named staff MFA. Restrict diagnostics to consented read-only scope. Record every access.
- **Interaction** — Close read-only diagnostics on expiry. Keep masked ticket history.
- **Phone** — Stack queue above conversation. Keep consent banner and countdown reachable above the bottom action.
- **Service** — `POST /staff/tickets/{id}/reply`
- **PostgreSQL** — No baseline relation required. Add `ticket`, `support_grant`, `staff_audit`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Require active grant on each diagnostic request, stop access immediately on revocation and retain masked support history.
- **Root source** — `src/app/staff/o04-support/page.tsx`. Handler entry — `src/app/api/v1/staff/tickets/[id]/reply/route.ts`.
- **Next screens** — O01 Overview and companies · O05 Health and audit. Check live consent on every diagnostic read. Close access on expiry.

### O05 Health and audit

`/staff/o05-operations` · Primary action **Review failed job**

```text
Health and audit                              [Review failed job]
────────────────────────────────────────────────────────
Top      Health metrics
Main     failed jobs
Summary  redacted event drawer
```

- **Fields and displayed data** — Service, time window, severity, job ID?, operator?
- **Behavior** — Show queue delays, failed imports, backup age and restore tests. Retry safe jobs only. Redact secrets and customer content.
- **Interaction** — Expose retry only for idempotent jobs. Display last backup and restore test.
- **Phone** — Stack health metrics above failed jobs. Keep redacted event drawer reachable above the bottom action.
- **Service** — `POST /staff/jobs/{id}/retry`
- **PostgreSQL** — `job`. Add `staff_audit`.
- **Offline mode · Online** — Require a live authenticated service for this action. Never add it to the outbox.
- **Handler and acceptance rule** — Check dedupe key, lease expiry and permitted job type. Retry only safe work. Preserve prior failure details with secrets removed.
- **Root source** — `src/app/staff/o05-operations/page.tsx`. Handler entry — `src/app/api/v1/staff/jobs/[id]/retry/route.ts`.
- **Next screens** — O05 current detail. Review the retry outcome and preserve original failure evidence.

## Acceptance and review

- [ ] **Workflow** — Simulate trial expiry, grace after paid renewal failure and two identical successful callbacks. Restore access once. Revoke support during an open ticket and verify immediate denial.
- [ ] **Database** — Run duplicate and out-of-order webhook events, failed payment with recovery, trial expiry, access epoch rotation and an expired support grant. Confirm subscription edits never post inventory. Run an isolated database restore.
- [ ] **Reconnect** — Revoke an offline device during queued work. Test recovery without permission escalation. Roll out a service worker update while pending commands exist. Verify old envelopes can replay after a compatible upgrade and remain paused after an incompatible upgrade.
- [ ] **Exit** — Deliver one image digest, release and rollback evidence, scoped role checks, backup and restore evidence, synchronized stock reconciliations, supported browser matrix and remaining constraints. Never describe unimplemented integrations as live.

### Independent review prompt

```text
Review phase 10 as a product tester and backend reviewer. Read the actual diff
and run the app. Cover C01, C02, C03, C04, C05, C06, C07, C08, C09, O01, O02, O03, O04, O05 at 1440, 1024 and 360 px.
Cross-check every route, validation, primary action and recovery state above.
Use two tenants and a non-owner database role. Probe only the isolated test fixtures.
Check that no reconnect creates a second official effect. For online-only actions
verify a disconnected attempt cannot produce a success state. Test a lost response.
Trace this failure scenario end to end.
Run duplicate and out-of-order webhook events, failed payment with recovery, trial expiry, access epoch rotation and an expired support grant. Confirm subscription edits never post inventory. Run an isolated database restore.
Report screen ID, reproduction steps, actual result, expected result and evidence.
Fix defects, repeat the checks and explicitly identify untested behavior.
```

### npm verification

Use the root scripts once implemented. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:db` against the test environment. Use `npm run build` followed by `npm run test:e2e` on the built server. Run `npm run test:outbox` for shared queue regressions. The aggregate command `npm run verify` performs these checks in order. Never run schema changes during installation or build.

### Handoff prompt

Copy [the phase handoff](../shared/HANDOFF.md) to `development/handoffs/phase-10.md` and record observed evidence there. List the migration and build IDs, newly supported command versions, local storage upgrades, server and browser checks, deferred integrations and rollback steps. Record evidence in a working copy of [the acceptance register](../verification/ACCEPTANCE.csv) under development/. Never mark a row passed on the basis of this specification alone.

[Previous](09-Reports-and-analytics.md) · [Index](../START-HERE.md)
