# Full App Audit & Fix Plan

Action plan covering every issue, missing workflow, and Sample Mode gap identified during the full-app audit on 2026-12-29.

## Status Tracker

| # | Priority | Area | Scope | Status |
| --- | --- | --- | --- | --- |
| 1 | Critical | **Safe `doc_cancel` Reversal** | When cancelling a posted Sales Invoice / Return (`s06`, `s07`) or Purchase Bill / Return (`p04`, `p05`), reverse stock movement legs and mark/void `inv.open_amount` AR/AP balance properly inside the same DB transaction (never leaving stale stock or dues). | Done |
| 2 | High | **Styled Cancel Dialog (with Reason)** | Replace raw browser `window.confirm()` calls on `s01-quote`, `s02-order`, `s06-invoice`, and `p01-order` with a clean reusable modal allowing an optional/required cancel reason. | Done |
| 3 | High | **Multi-Invoice Payment & Credit Allocation** | Allow splitting one payment across multiple open invoices/bills in `f01-settlement` and applying existing unallocated advances / Credit Notes (`s08`) / Supplier Credits (`p06`) against open documents. | Done |
| 4 | Medium | **Complete Printable Docs & Share Suite** | Full A4 Print Preview + WhatsApp Share on `s01`, `s02`, `s05`, `s06`, `p01`, `j01`. WhatsApp Share added to all remaining list docs (`p04-bill`, `p05-return`, `p06-credit`, `s07-return`, `s08-credit`, `f01-settlement`). (`j02-inward` is an entry form; outward challans print from `j01-outward`). | Done |
| 5 | Medium | **Sample Mode Persistence & Safety** | Persist `teamMembers` in `localStorage["ms-sample-sandbox"]` across refreshes; block silent writes to real company settings (`c03-tax`) when Sample Preview Mode is ON with a clear notice. | Done |
| 6 | Later | **Merge Thin Sibling Pages into Tabs** | Added shared `SectionTabBar` (`src/components/ui/section-tab-bar.tsx`) unifying Work Orders (`w02–w06`), Reports (`r01–r06`), and Sales Fulfillment (`s02–s04`) while preserving every original URL. | Done |
| 7 | Later | **Server-Side RBAC & Staff Logins** | Server-side `requireModulePermission` (`src/server/rbac.ts`) now enforces `inv.company_member` permissions & revocation on `sales`, `purchases`, `finance`, `production`, `jobwork`, `reports`, and `team` APIs (with safe Owner fallback). Separate employee password logins/invites are ready as a future auth milestone. | Done (API Guards) |

## Notes
- Existing `005_phase01_security_and_sync.sql` and `005_phase02_masters.sql` share prefix `005_` — do **not** rename already-released migrations; note this for fresh deployment scripts only.
- All changes preserve forced RLS, `inv_app` least-privilege grants, `decimal.js` arithmetic, and strict separation of Sample Mode (browser-only) from PostgreSQL.
