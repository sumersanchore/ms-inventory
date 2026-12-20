# PostgreSQL design and migration plan

Additive migration 013 introduces a restricted owner verification resend broker. It updates the existing challenge atomically using an active session and a 60-second cooldown. No table shapes or prior migration files change.

Active migrations live in `src/database/migrations`. The checksummed runner tracks both historical 005 files without rewriting SQL. Release 010 adds broker-owner RLS policies, restores the restricted identity grants and removes staff-plane grants from the owner runtime role. Disposable PostgreSQL tests check migration reapplication and forced RLS. See the [handoff](handoffs/phase-01.md) for recovery and validation limits.


## Phase 00 evidence - 20 December 2026

Tested 001_core.sql, 002_quick.sql and 003_runtime_grants.sql on isolated PostgreSQL 17.12. Replays skipped applied files. Runtime has registry read and tenant helper access only. CLI requires explicit migration credentials and isolated database confirmation. No business migration beyond the approved baseline is included. See the [handoff](handoffs/phase-00.md).


**Status - Phase 00 baseline implemented.** [001_core.sql](../dev-docs/postgres/001_core.sql) defines 38 tables in inv, scoped keys, forced RLS, an access epoch, immutable journals, projections, document links, settlement, production, custody and subscription primitives. [002_quick.sql](../dev-docs/postgres/002_quick.sql) defines one invoker function for a single base-unit line of untracked consumable receipt or consumption. Neither file is an upgrade for an existing database.

## Write path

1. Derive tenant, actor and enrolled device from authenticated server context. On one pg client begin READ COMMITTED, use parameterized `SELECT set_config('app.company_id',$1,true)`, lock company then device, check active owner and epoch, then lock the company stream FOR UPDATE. Take stronger locks up front for configuration changes. Check generation under lock.
2. Find the scoped command receipt. Return the stored result for a matching canonical versioned payload and identity. Reject ID_REUSED for changes. Validate subscription, modules, periods, dependencies, document and master versions, count freezes, tracking, precision and availability. Lock affected source lines, costs, balances and open amounts in deterministic key order within each class.
3. Persist terminal business conflicts without stock changes or a new revision. On success allocate official numbers under the fiscal series counter and advance head once. Atomically write receipt, change_set, documents, line links, movements, balances, cost, reservations, monetary effects, audit, sync_payload and due jobs as applicable. Include drafts in the stream when replicated. Keep providers outside the transaction.
4. Acknowledge only after commit. Roll back before releasing the client on failure. Retry deadlocks and serialization failures with bounded jitter and the same ID. Retain permanent stock and money dedupe keys subject to approved retention. Prune payloads with floor advancement only, keeping movement and change headers.

## Baseline gaps and ordered migrations

Each row describes planned deltas beyond the screen table below. Reuse relations introduced earlier. Keep quantities, ownership, eligibility and links typed. Use validated JSONB for immutable display snapshots, optional specifications, diffs and transport.

| Phase | Add or strengthen | Required relationship or guard |
|---|---|---|
| 00 | Checksum registry, release lock, separate migrator and application grants | Refuse drift or unknown existing schema. No automatic reference SQL on startup |
| 01 | Identity binding, sessions, setup receipts, company_settings, offline_lease, snapshot_manifest, device diagnostics | Unique verified subject and setup key, one non-null owner and one subscription per company. Bootstrap company, subscription, stream, preferences and default location together. Bind lease to device, actor, epoch and expiry. Restrict the global principal directory |
| 02 | Catalog extensions, upload_session, opening source link, import rows and file ownership | Enforce acyclic categories, unique variant signatures and active normalized barcodes, valid item-unit pairs, measured versus fixed conversions, nonoverlapping equal-priority prices and target above trigger. Unique batch key and row number, one opening effect per source. Prevent changing posted tracking or base unit |
| 03 | Version mutable masters, count scopes, recalls, transit links, location ownership, capture time and late flag | Partial unique active freeze per location. Validate every stock writer including quick entry. Match key mode to item tracking, one whole owned serial across bins, block expired or recalled issues. Require eligible custody target. Distinguish missing observations from zero |
| 04 | order_terms, inspection_split, tax_code_version, tax_line, supplier proof and variance | Link order → receipt → inspection → bill/return by eligible line. Enforce nonnegative full splits, cap aggregate fulfillment under source lock. Normalize supplier references, review duplicates. Keep supplier date separate. Replacement reopens demand once |
| 05 | shipment, package_line, external_supply, invoice_series, delivery attempts | Preserve reservations through packing. Link dispatch to allocation, invoice and original serial returns. Cap billed, returned and credited quantities. Require proof for direct supply with no warehouse legs. Enforce unique historical official numbers |
| 06 | payment_detail, expense_category, cost_link, reconcile_case, settlement versions | Match document party to open amount and settlement, currency and allowed debit/credit pair. Lock residual before allocation. Void only the matching original once. Preserve advances and cap refunds. Deduplicate capitalized source charges |
| 07 | run_material, genealogy, output capture, charge and scrap recognition | Pin released recipe, prevent cycles and changes after activation. Require finite positive yield and inputs, valid run numbers and finite WIP. Trace input lines to outputs. Cap consumption by custody and enforce zero unexplained residual at closure |
| 08 | job_terms, exchange factors, loss approvals, tool_service | Sum finite processed equivalents, unused, scrap and approved loss across partial returns under outward lock. Require linked charge or waiver. Require serialized asset, one open checkout, pass before reissue |
| 09 | saved_report, export_job, projection checkpoints when warranted | Scope fingerprint, generation and cutoff. Deduplicate jobs, expire links, recheck access on download. Aggregate each fact before joins to avoid multiplied totals |
| 10 | Notification rules and deliveries, owner_transfer, retention_hold, usage counters, provider state and isolated control schema | Unique alert per episode and one pending single-use transfer. Rotate epoch atomically. Dedupe verified provider events and reconcile ordering. Separate staff identities, roles, offers, tickets, expiring revocable grants and append-only staff audit |
| 11 | Grant and index audit, recovery rehearsal, reconciliation | Verify schema upgrades, previous reader compatibility, restored generation and every tenant table under actual runtime roles |

### Specific review findings

- The RLS loop covers only tables present in 001. Every new company table needs ENABLE and FORCE RLS, USING and WITH CHECK, tenant-leading composite UUID keys and matching foreign keys. Grant only needed schema, function and row privileges including those needed for locking. Deny public execution, DDL, TRUNCATE, superuser, ownership and BYPASSRLS to runtime. Separate bootstrap, staff and migration credentials. Test missing scope and cross-company reads and writes.
- The immutable triggers cover movement, change_set, command_receipt, audit_event, wip_entry and allocation. Protect posted document fields, lines, snapshots and links separately. Allow only legal lifecycle transitions. Block dependent reversals, require reason and preview, append compensating documents, use linked returns for partial corrections. A unique source_cmd alone would break multi-document Sell now.
- quick_v1 hardcodes April fiscal start and lacks generation, dependency, count and full subscription checks. Its invalidations need authorized materialization for pull. Do not expose raw SQL as an endpoint. Map typed actions to a common service and validate full envelopes first. Schema checks alone do not prevent overbilling, incompatible line links, duplicate serial holdings or excess allocation.
- Review location code uniqueness (company-wide in 001 versus bin within warehouse in M07). Proposed separate stable location code and warehouse-local display bin. Add tenant-prefixed indexes for document party/date/id, open dues by party/side/due date, reverse FK lookups, active holds, due jobs, recall and lot expiry. Retain existing stock history, reverse line links and partial checkout uniqueness. Verify plans and lock waits before adding summaries or partitioning.

## Numerical and accounting rules

Use decimal.js with explicit precision and rounding matching NUMERIC. Reject non-finite, excess scale and overflow before coercion. Quantities and costs use six places, unit precision may be lower, fixed factors up to nine. Preserve package count and measured base weight. Apply discounts before tax, round line amounts to paise, sum and show rounding separately. Freeze party, address, conversion, rate and tax terms.

Available equals eligible sellable quantity less reservations. Only the matching order may additionally consume its own reservation. Owned includes company-owned holds, transit and custody. Record supplier-owned goods separately. Services never move stock. At company SKU level add receipt value to carrying value. Remove round(carrying × quantity / owned, 6) on issue and exact residual on final issue. Internal legs net to zero. Restore sales returns at original cost. Book supplier differences separately. Consumption moves value into WIP once. Use posting revision for valuation and label business-date views. No backdated cost reordering.

## Operation and recovery

Use versioned additive SQL under a release lock. Expand, dual-read, backfill bounded batches, switch writers and verify before retirement after the offline window. Test clean apply, rerun, drift, rollback and upgrade in isolated databases. Keep prior compatible app digest. Bound pool by available connections after reserves divided by maximum replica count. Monitor queue, stream contention, deadlocks, oldest job, WAL lag and payload growth.

Nightly and after recovery reconcile movements to balances and item_cost, reservations to holds on sellable stock, and check serials, open allocations, WIP and custody independently. Require positive scoped fixtures and zero unexplained discrepancies. Freeze affected writes and investigate any mismatch. Use encrypted daily base backups and continuous WAL archive, protect private files and restore keys separately. Rehearse isolated point-in-time recovery quarterly against proposed 15-minute RPO and four-hour RTO. Rotate generation, compare receipts and physical evidence before resuming replay. Device-only work needs its own recovery path.

## Per-screen schema coverage

Core and addition columns preserve [source mappings](../dev-docs/shared/SCREEN-MAP.csv). A dash means no named addition in that row. Apply the phase-wide constraints above as well.

## [Phase 01](../dev-docs/phases/01-Foundation-and-onboarding.md)

| ID | Reference relations | Screen map additions | Posting or access rule |
|---|---|---|---|
| A01 | principal | — | Accept the terms version with the identity provider. Verify the email before creating a company. Never log a password or disclose account existence. |
| A02 | principal, device | — | Throttle recovery and factor attempts. Rotate session on verification. Offer offline unlock only for a previously enrolled vault with a valid lease. |
| A03 | company, stream, subscription, warehouse, location | company_settings | Deduplicate the setup submission by verified identity and setup ID. Create defaults and return the existing workspace if the response was lost. |
| A04 | company | company_settings | Derive completed tasks from records. Store explicit skips against the settings version so an old tab cannot undo progress. |
| A05 | balance, stock_key, document, item_cost | — | Return the warehouse, as-of time, KPI definition and drill-through filters. Keep cached and pending quantities visually separate. |
| A06 | command_receipt, document | — | Route eligible activity into the target handler once. Preserve the draft while its destination is unavailable. Offline Sell now queues only the proposed dispatch with a linked invoice draft for online review. |

## [Phase 02](../dev-docs/phases/02-Item-masters-and-migration.md)

| ID | Reference relations | Screen map additions | Posting or access rule |
|---|---|---|---|
| M01 | item, stock_key, item_cost, barcode | — | Create provisional SKU by UUID. Match normalized SKU and barcode on sync. Hold child transactions on collision. Edit existing items online with a version check. |
| M02 | item | item_profile, reorder_rule | Validate INR values and location thresholds. Bump item version when rates change. Existing invoice snapshots stay unchanged. |
| M03 | item | variant_group, item_profile | Hash sorted attribute pairs into a stable variant signature. Preview missing units, duplicate names and limits. Generate the chosen combinations in one transaction. |
| M04 | item | category, brand | Check ancestor path and dependent records before a change. Archive referenced nodes and return the dependent item count. |
| M05 | item | attribute_def | Version the allowed values and validate sample attributes. Report nonconforming SKUs before enforcing a newly required field. |
| M06 | unit, item_unit, item | — | Reject conversion cycles and fractional serials. Bump the parent version. Freeze the base unit after movement. Historical lines retain their rates. |
| M07 | warehouse, location, balance | — | Generate a sellable location even without bins. Keep hold and transit distinct. Check subscription and open transfers before removing a warehouse. |
| M08 | party | party_address | Use provisional ID and explicit roles. Suggest tax ID matches without auto-merging. Restrict edits and credit terms to online review. |
| M09 | party, item_unit | price_tier | Reject overlapping equivalent tiers. Resolve valid party, date, unit and minimum quantity deterministically and snapshot the applied price. |
| M10 | employee, checkout | — | Keep staff records independent of the authentication directory. Disable only after all custody items return. |
| M11 | job | import_batch, import_row | Parse into staging with row and column diagnostics. Confirm against the reviewed file digest and mapping version. Return the original batch for a repeated key. |
| M12 | document, doc_line, movement, balance, item_cost, open_amount | — | Reconcile typed quantities, values and dues separately. Guard each opening row against replay. Correct with linked compensating records. |

## [Phase 03](../dev-docs/phases/03-Inventory-and-scanning.md)

| ID | Reference relations | Screen map additions | Posting or access rule |
|---|---|---|---|
| I01 | balance, location, stock_key, item_cost | — | Return per-bucket quantities and confirmed availability. Join by tenant and tracking key. Missing offline scope is unknown, never zero. |
| I02 | movement, document, doc_line, change_set | — | Order by revision and leg. Calculate opening before filtering visible rows. Show local coverage bounds and preserve the source link. |
| I03 | movement, balance, item_cost, document | — | Use quick.v1 for one untracked consumable in the base unit. Route a supplier delivery to P02. Reject invalid costs, count locks and duplicate evidence. |
| I04 | balance, movement, employee, location | — | Use quick.v1 only for the narrow consumption example. Production uses typed recipient and purpose. Custody moves two legs. Cap returns by the unreturned source quantity. |
| I05 | document, line_link, location, balance, movement | — | Link arrivals to shipped lines. Use a transit location and preserve company value. A receipt depends on dispatch and cannot exceed open transit. |
| I06 | document, balance, movement, audit_event | — | Collect count, evidence and purpose locally. Require online comparison to current reserved stock and explicit value approval before adjustment. |
| I07 | movement | count_session, count_scope, count_line | Freeze scope online. Queue observations under the granted cutoff. A changed cutoff requires review. Closing, cancellation and unlock require a server response. |
| I08 | stock_key, movement | lot_recall | Trace cached history with a coverage banner. Require online confirmation to hold or recall. Recheck blocked and expired keys during posting. |
| I09 | balance, document | reorder_rule | Subtract unreserved demand from available plus confirmed inbound. Deduplicate supplier drafts online by shortage set and current purchase state. |
| I10 | barcode, stock_key | label_template | Render approved cached labels using stable codes and units. Unknown scans offer lookup. Creation of new global codes and template changes requires connectivity. |

## [Phase 04](../dev-docs/phases/04-Purchasing-and-inspection.md)

| ID | Reference relations | Screen map additions | Posting or access rule |
|---|---|---|---|
| P01 | document, doc_line, party | — | Queue the selected supplier, due date and lines. Resolve provisional suppliers first. Assign the PO number on confirmation. Sending the official PDF is a separate online action. |
| P02 | document, doc_line, line_link, stock_key, movement, balance, item_cost | — | Check supplier slip uniqueness, PO remaining and inspection flag. Split lots and bins per line. Reject the full command if even one line exceeds authorization. |
| P03 | line_link, movement, balance | inspection_split | Conserve the inspected scope. Move only new passes out of hold. Distinguish failed from still pending. For S07 reference the return instead of a GRN. |
| P04 | document, doc_line, line_link, open_amount | — | Match to accepted quantity less earlier bills or eligible direct proof. Record approved price variances separately and create a payable. No stock legs. |
| P05 | document, movement, balance, line_link | — | Remove from the original eligible bucket. Reopen replacement demand once. For billed lines propose a vendor credit without automatically paying it. |
| P06 | open_amount, allocation, document | — | Limit by eligible billed returns and uncredited value. Application reduces an open payable. Refund proceeds through F01. |

## [Phase 05](../dev-docs/phases/05-Sales-and-dispatch.md)

| ID | Reference relations | Screen map additions | Posting or access rule |
|---|---|---|---|
| S01 | document, doc_line, party | — | Cache the rate decision and validity. Save the quote on sync. Issue official correspondence online. Reconfirm expired prices before conversion. |
| S02 | document, doc_line, reservation, balance | — | Reserve from available after validation. Store the remainder as demand. Show a local request as unconfirmed and never promise stock until accepted. |
| S03 | line_link, document | external_supply | Choose allocation, linked procurement or direct delivery. Direct supply requires delivery proof, a billing link and zero warehouse legs. |
| S04 | reservation | shipment, package_line | Require order allocation and distinct serials. Preserve commitments while packing. Reject stale or already sealed packages and keep amendments explicit. |
| S05 | document, movement, balance, reservation | shipment | Release matched reservations and issue once. Recheck lot expiry and delivery scope. Only a committed dispatch yields a formal challan. Failed transport still needs S07. |
| S06 | document, doc_line, line_link, open_amount | tax_line | Bill only open deliveries. Online Sell now writes dispatch and invoice in one transaction. When an offline dispatch already synced, use invoice-only with its ID. |
| S07 | document, line_link, movement, balance | — | Limit returns by dispatched quantity less prior returns. Check original serial and value. Receive to hold. Use inspection before releasing any units. |
| S08 | document, open_amount, allocation | tax_line | Cap credit against billed eligible amounts. Exclude compensated replacements. Add a customer credit and expose only the unused part for refund. |

## [Phase 06](../dev-docs/phases/06-Payments-expenses-and-statements.md)

| ID | Reference relations | Screen map additions | Posting or access rule |
|---|---|---|---|
| F01 | document, open_amount, allocation | payment_detail | Capture reference and proof without changing dues offline. On submit lock both sides in ID order. Prevent duplicate allocations and receipt numbers. |
| F02 | document, file_ref | expense_category, cost_link | Save the evidence and supplier details locally. Require online duplicate and job-link checks. Never capitalize the same charge twice. |
| F03 | open_amount, allocation, document | — | Rebuild due balances and advances from posted records and voids. Include statement cutoff on every page. Recheck outstanding values online for settlement. |

## [Phase 07](../dev-docs/phases/07-Production-and-costing.md)

| ID | Reference relations | Screen map additions | Posting or access rule |
|---|---|---|---|
| W01 | recipe, ingredient, item | — | Detect recursive dependencies using a tenant-scoped recursive query. Retire the previous active recipe atomically. Keep existing runs pinned to the approved version. |
| W02 | document, production_run, recipe | — | Scale ingredients by planned yield. Show unmet demand and record recipe ID before release. A cancelled work order with prior usage requires reconciliation. |
| W03 | movement, location, production_run | run_material | Move source to job custody. Require an active job, validate excess and preserve source cost. Unused returns cannot exceed issued less consumed. |
| W04 | movement, wip_entry | run_material | Consume from job custody only. Carry actual issue value into WIP with trace links. Block a dependent run after a failed issue. |
| W05 | production_run, wip_entry, movement | genealogy | Queue measured output as a pending production record. Commit finished stock online only after validating cost allocation, rejects and recovery. Ensure no duplicate scrap recognition. |
| W06 | wip_entry, production_run, document | — | Require zero unexplained material, open holds and WIP before closure. Link unresolved scrap and unit discrepancies back to the run. |

## [Phase 08](../dev-docs/phases/08-Job-work-and-tools.md)

| ID | Reference relations | Screen map additions | Posting or access rule |
|---|---|---|---|
| J01 | document, movement, location | job_terms | Capture processor, operation, ratio, expected return and outward quantities. Move owned goods to vendor custody after validation. Number official challan online. |
| J02 | processing_return, line_link, movement | — | Match each outward line. Account for actual output and equivalent input separately. Convert loss proposals into an unresolved hold until online approval. |
| J03 | processing_return, document | job_terms, cost_link | Approve loss with reason. Require remaining equivalent input of zero, match final charges once and freeze closure evidence. |
| T01 | asset, stock_key | — | Create against a serialized item only. Require a unique active tag, current condition and valid location. Reuse the underlying stock key. |
| T02 | asset, checkout, employee, location, movement | — | Check service status, availability and active holder. An open-checkout unique index safeguards races. Return a conflict with the current custody reference. |
| T03 | checkout, stock_key, movement | tool_service | Queue usable and damaged returns by issue ID. Route damaged tools to unavailable custody. Loss and write-off require online approval. |
| T04 | asset, movement | tool_service | Capture photos and notes offline. Confirm a pass or retirement online. Service completion cannot return a tool that is still checked out. |

## [Phase 09](../dev-docs/phases/09-Reports-and-analytics.md)

| ID | Reference relations | Screen map additions | Posting or access rule |
|---|---|---|---|
| R01 | job | saved_report, export_job | Show cached results with coverage bounds. Issue an export online from a stable scope, revision, locale and filters. Reauthorize download. |
| R02 | movement, item_cost, balance | — | Use item average at the requested cutoff. Aggregate unlike units only by value. Identify ownership separately from physical location. |
| R03 | movement, line_link | reorder_rule | Age by receipt layers for analysis, excluding internal relocations from age reset. Show demand and idle days without changing the valuation method. |
| R04 | document, doc_line, movement, line_link | — | Aggregate revenue and matched dispatch cost separately before joining. Exclude tax and deduct linked returns. Zero sales has undefined percentage margin. |
| R05 | production_run, wip_entry, processing_return, checkout | — | Show WIP value beside unconsumed custody by unit. Include overdue returns and original document IDs. Avoid multiplying joined input rows. |
| R06 | movement, stock_key, audit_event | genealogy | Return authorized exception summaries and source IDs. Offline results omit private audit details. Link recalls to an online review. |

## [Phase 10](../dev-docs/phases/10-Settings-billing-and-platform-operations.md)

| ID | Reference relations | Screen map additions | Posting or access rule |
|---|---|---|---|
| C01 | job | notification_rule, notification_delivery | Require a verified target. Use a unique rule, episode and channel key so retries are safe. Reset episode only after the condition clears. |
| C02 | job, audit_event | notification_rule | Allow only explicit triggers and reminder or draft actions. Preview sample inputs and stop rules from writing stock. |
| C03 | company | company_settings, tax_code_version | Validate registration and effective dates, preview both tax modes and retain earlier snapshots. Flag affected pending documents for review. |
| C04 | doc_counter | invoice_series, company_settings | Reserve one fiscal sequence per series. Prevent collisions across prefixes and preserve prior printed snapshots. |
| C05 | company | company_settings, count_scope | Check active counts, unfulfilled documents and local queue warnings. Revalidate old offline work against locks at sync. |
| C06 | principal, company, device | owner_transfer | Require fresh MFA and successor verification. Transfer ownership once, increment access epoch, revoke old sessions and review pending data separately. |
| C07 | subscription, payment_event, company | — | Verify amount, currency, offer and organization. Use verified callbacks and provider reconciliation to derive write access. Do not trust a redirect. |
| C08 | audit_event | export_job, retention_hold | Use a scoped export manifest with short-lived access. Require reauthentication and a separate audited retention check for deletion requests. |
| C09 | file_ref | ticket, support_grant | Use scope-limited support consent, off by default. Verify ownership of evidence and provide immediate revocation. |
| O01 | subscription | staff_identity, staff_audit | Require staff MFA and metadata-only access via a restricted control-plane projection. Never expose the owner vault in staff sessions. |
| O02 | payment_event, subscription | staff_audit | Check staff scope and provider state. Replaying a settled event must return the existing result without another refund or entitlement. |
| O03 | — | offer, staff_audit | Validate eligibility and expiration at server time. Lock redemption cap and maintain applied price history. |
| O04 | — | ticket, support_grant, staff_audit | Require active grant on each diagnostic request, stop access immediately on revocation and retain masked support history. |
| O05 | job | staff_audit | Check dedupe key, lease expiry and permitted job type. Retry only safe work. Preserve prior failure details with secrets removed. |
