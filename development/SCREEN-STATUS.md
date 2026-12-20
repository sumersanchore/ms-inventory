# Screen delivery register

The consolidated build retains 78 registered screen routes. Route availability is only one check. Phase 01 evidence covers the local owner workflow and basic responsive navigation. See the [handoff](handoffs/phase-01.md).


## Phase 00 evidence - 20 December 2026

No screen IDs belong to Phase 00. Public, owner, staff and offline pages are technical shells only. None of the 78 business screens has been advanced by this release. See the [handoff](handoffs/phase-00.md).


Baseline from [SCREEN-MAP.csv](../dev-docs/shared/SCREEN-MAP.csv). Each ID has one owning phase. Phases 00 and 11 cover all screens indirectly and add no screen IDs. See [API](API-REGISTRY.md), [database](DATABASE-PLAN.md) and [offline](OFFLINE-SYNC-STATUS.md) for implementation requirements.

Update status and link evidence against the ID after each review. Use [project status definitions](PROJECT-STATUS.md). Counts at intake were 78 Not Started and zero in every other state.

## [Phase 01](../dev-docs/phases/01-Foundation-and-onboarding.md)

| ID | Screen | UI route | Primary action | Offline | Status | Evidence |
|---|---|---|---|---|---|---|
| A01 | Register | `/auth/a01-join` | Create account | Online | In Progress | Local verification exercised. Hosted email adapter implemented with simulated provider responses. Live delivery pending |
| A02 | Sign in and recovery | `/auth/a02-access` | Sign in | Online | In Progress | Browser sign-in and session revocation exercised |
| A03 | Business setup | `/app/a03-setup` | Save company | Online | In Progress | Restricted-role provisioning and setup-ID retry exercised |
| A04 | Setup checklist | `/app/a04-checklist` | Continue setup | Online | In Progress | Checklist screen wired. Skip/resume and stale tab review pending |
| A05 | Home | `/app/a05-overview` | Receive purchase | Cached | In Progress | Browser Home and Receive purchase navigation at multiple widths |
| A06 | Quick entry | `/app/a06-quick` | Review entry | Queue | In Progress | Online quick posting shares service with replay. Browser vault integration pending |

## [Phase 02](../dev-docs/phases/02-Item-masters-and-migration.md)

| ID | Screen | UI route | Primary action | Offline | Status | Evidence |
|---|---|---|---|---|---|---|
| M01 | Item | `/app/m01-item` | Save item | Queue | Not Started | — |
| M02 | Item purchasing and pricing | `/app/m02-rates` | Save rates | Online | Not Started | — |
| M03 | Groups and variants | `/app/m03-variants` | Create variants | Online | Not Started | — |
| M04 | Categories and brands | `/app/m04-taxonomy` | Save record | Online | Not Started | — |
| M05 | Specifications | `/app/m05-attributes` | Apply fields | Online | Not Started | — |
| M06 | Units and conversion | `/app/m06-units` | Save conversion | Online | Not Started | — |
| M07 | Warehouse and bin | `/app/m07-locations` | Save location | Online | Not Started | — |
| M08 | Contacts | `/app/m08-parties` | Save contact | Queue | Not Started | — |
| M09 | Price list | `/app/m09-prices` | Publish list | Online | Not Started | — |
| M10 | Employee and department | `/app/m10-people` | Save employee | Online | Not Started | — |
| M11 | Import wizard | `/app/m11-import` | Import valid batch | Online | Not Started | — |
| M12 | Opening balances | `/app/m12-opening` | Post opening | Online | Not Started | — |

## [Phase 03](../dev-docs/phases/03-Inventory-and-scanning.md)

| ID | Screen | UI route | Primary action | Offline | Status | Evidence |
|---|---|---|---|---|---|---|
| I01 | Stock explorer | `/app/i01-balances` | View ledger | Cached | Not Started | — |
| I02 | Ledger | `/app/i02-history` | Open source | Cached | Not Started | — |
| I03 | Other receipt | `/app/i03-receipt` | Post receipt | Queue | Not Started | — |
| I04 | Internal issue and return | `/app/i04-issue` | Review movement | Queue | Not Started | — |
| I05 | Transfer | `/app/i05-transfer` | Dispatch transfer | Queue | Not Started | — |
| I06 | Adjustment | `/app/i06-adjust` | Post adjustment | Evidence | Not Started | — |
| I07 | Physical count | `/app/i07-count` | Start count | Mixed | Not Started | — |
| I08 | Lot and serial trace | `/app/i08-trace` | Place on hold | Cached | Not Started | — |
| I09 | Replenishment | `/app/i09-reorder` | Draft purchase orders | Cached | Not Started | — |
| I10 | Labels and scanner | `/app/i10-labels` | Print labels | Local | Not Started | — |

## [Phase 04](../dev-docs/phases/04-Purchasing-and-inspection.md)

| ID | Screen | UI route | Primary action | Offline | Status | Evidence |
|---|---|---|---|---|---|---|
| P01 | Purchase order | `/app/p01-order` | Confirm order | Queue | Not Started | — |
| P02 | Goods receipt (GRN) | `/app/p02-receive` | Post GRN | Queue | Not Started | — |
| P03 | Inspection | `/app/p03-inspect` | Save inspection | Queue | Not Started | — |
| P04 | Purchase bill | `/app/p04-bill` | Post bill | Online | Not Started | — |
| P05 | Purchase return | `/app/p05-return` | Post return | Queue | Not Started | — |
| P06 | Vendor credit | `/app/p06-credit` | Post vendor credit | Online | Not Started | — |

## [Phase 05](../dev-docs/phases/05-Sales-and-dispatch.md)

| ID | Screen | UI route | Primary action | Offline | Status | Evidence |
|---|---|---|---|---|---|---|
| S01 | Quotation | `/app/s01-quote` | Send quote | Queue | Not Started | — |
| S02 | Sales order | `/app/s02-order` | Confirm order | Queue | Not Started | — |
| S03 | Backorders and direct supply | `/app/s03-shortage` | Allocate supply | Online | Not Started | — |
| S04 | Pick and pack | `/app/s04-pack` | Seal package | Queue | Not Started | — |
| S05 | Dispatch and challan | `/app/s05-dispatch` | Post dispatch | Queue | Not Started | — |
| S06 | Invoice | `/app/s06-invoice` | Post invoice | Online | Not Started | — |
| S07 | Sales return | `/app/s07-return` | Receive to hold | Queue | Not Started | — |
| S08 | Credit note | `/app/s08-credit` | Post credit note | Online | Not Started | — |

## [Phase 06](../dev-docs/phases/06-Payments-expenses-and-statements.md)

| ID | Screen | UI route | Primary action | Offline | Status | Evidence |
|---|---|---|---|---|---|---|
| F01 | Payments and refunds | `/app/f01-settlement` | Record payment | Evidence | Not Started | — |
| F02 | Expenses | `/app/f02-expense` | Save expense | Evidence | Not Started | — |
| F03 | Party statement | `/app/f03-statement` | Settle selected | Cached | Not Started | — |

## [Phase 07](../dev-docs/phases/07-Production-and-costing.md)

| ID | Screen | UI route | Primary action | Offline | Status | Evidence |
|---|---|---|---|---|---|---|
| W01 | Bill of materials | `/app/w01-recipe` | Activate revision | Online | Not Started | — |
| W02 | Work order | `/app/w02-work-order` | Release job | Online | Not Started | — |
| W03 | Material issue | `/app/w03-issue` | Issue to job | Queue | Not Started | — |
| W04 | Consumption | `/app/w04-consume` | Record consumption | Queue | Not Started | — |
| W05 | Output and costing | `/app/w05-output` | Post output | Mixed | Not Started | — |
| W06 | Scrap and closure | `/app/w06-close` | Close work order | Online | Not Started | — |

## [Phase 08](../dev-docs/phases/08-Job-work-and-tools.md)

| ID | Screen | UI route | Primary action | Offline | Status | Evidence |
|---|---|---|---|---|---|---|
| J01 | Outward challan | `/app/j01-outward` | Issue challan | Queue | Not Started | — |
| J02 | Inward receipt | `/app/j02-inward` | Receive material | Queue | Not Started | — |
| J03 | Pending and settlement | `/app/j03-settlement` | Close challan | Online | Not Started | — |
| T01 | Asset register | `/app/t01-assets` | Register asset | Online | Not Started | — |
| T02 | Tool issue | `/app/t02-checkout` | Issue tool | Queue | Not Started | — |
| T03 | Return and damage | `/app/t03-checkin` | Record return | Mixed | Not Started | — |
| T04 | Maintenance | `/app/t04-service` | Save service result | Evidence | Not Started | — |

## [Phase 09](../dev-docs/phases/09-Reports-and-analytics.md)

| ID | Screen | UI route | Primary action | Offline | Status | Evidence |
|---|---|---|---|---|---|---|
| R01 | Report centre | `/app/r01-reports` | Run report | Cached | Not Started | — |
| R02 | Stock and valuation | `/app/r02-value` | Inspect SKU | Cached | Not Started | — |
| R03 | Ageing and demand | `/app/r03-demand` | Review replenishment | Cached | Not Started | — |
| R04 | Trade and margin | `/app/r04-margin` | View transactions | Cached | Not Started | — |
| R05 | Factory and custody | `/app/r05-factory` | Open job | Cached | Not Started | — |
| R06 | Trace and exceptions | `/app/r06-exceptions` | Trace source | Cached | Not Started | — |

## [Phase 10](../dev-docs/phases/10-Settings-billing-and-platform-operations.md)

| ID | Screen | UI route | Primary action | Offline | Status | Evidence |
|---|---|---|---|---|---|---|
| C01 | Notifications | `/app/c01-alerts` | Save alert | Online | Not Started | — |
| C02 | Automation | `/app/c02-rules` | Enable rule | Online | Not Started | — |
| C03 | Company and tax | `/app/c03-tax` | Save tax profile | Online | Not Started | — |
| C04 | Document settings | `/app/c04-templates` | Save template | Online | Not Started | — |
| C05 | Inventory settings | `/app/c05-preferences` | Apply changes | Online | Not Started | — |
| C06 | Account security | `/app/c06-security` | Review security | Online | Not Started | — |
| C07 | Plan and checkout | `/app/c07-checkout` | Continue to payment | Online | Not Started | — |
| C08 | Data and audit | `/app/c08-audit` | Export data | Online | Not Started | — |
| C09 | Help and support | `/app/c09-help` | Submit ticket | Online | Not Started | — |
| O01 | Overview and companies | `/staff/o01-companies` | Inspect company | Online | Not Started | — |
| O02 | Subscription operations | `/staff/o02-billing` | Reconcile event | Online | Not Started | — |
| O03 | Offers | `/staff/o03-coupons` | Publish offer | Online | Not Started | — |
| O04 | Support desk | `/staff/o04-support` | Reply to ticket | Online | Not Started | — |
| O05 | Health and audit | `/staff/o05-operations` | Review failed job | Online | Not Started | — |
