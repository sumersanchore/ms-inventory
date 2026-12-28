# Invoice Module Plan

## 1. Current State (Before Upgrade)
- **Screen:** `src/app/(admin)/app/s06-invoice/page.tsx`
- **API:** `src/app/api/v1/sales/route.ts`
- **Capabilities already present:**
  - Invoice list with search (invoice #, customer, date), filter chips (`All`, `Sell Now`, `Invoice Only`), and 3 summary counters.
  - Drawer with two modes: **Sell Now (deducts stock)** and **Invoice Only (no stock movement)**.
  - Auto-fills saved selling rate and GST slab when selecting an item.
  - Atomic posting in PostgreSQL: next document number, stock deduction + recall hold check, receivable (`inv.open_amount`), tax line (`inv.tax_line`), and audit log.

## 2. Gaps Identified for Real Manufacturing / Steel Businesses
1. Only 1 item per invoice (real bills are multi-line).
2. No invoice detail view, printable A4 GST Tax Invoice, or PDF download.
3. No payment status (`Paid`, `Partial`, `Unpaid`, `Overdue`), collected amount, or balance due on the list.
4. No due date, payment terms, line discounts, freight/packing charges, round-off, PO reference, vehicle/LR #, or notes.
5. No CGST/SGST vs IGST tax split based on company state vs customer state.
6. No convert/import from an existing Sales Order or Dispatch Challan.
7. No one-click Record Payment from the invoice screen.
8. No quick link to issue a Credit Note from a posted invoice.
9. No lot/batch/serial input in the UI when billing tracked items.

## 3. Implementation Plan (All 4 Phases)

### Phase 1 — Multi-Item GST Invoice Builder
- Support **multiple line items** per invoice in both UI and `POST /api/v1/sales` (preserving backward compatibility with single-item `sell_now` payloads).
- Per-line fields: item picker (auto-fills rate, GST %, HSN), optional batch/lot/serial code for tracked items, quantity, rate, discount %, GST % slab, live line total.
- Header/metadata fields: customer (with GSTIN & state), warehouse (for Sell Now), payment terms / due date, PO reference, vehicle / LR #, notes.
- Charges & rounding: freight/packing charge, optional auto round-off to nearest rupee.
- Automatic **CGST + SGST** (same state) vs **IGST** (interstate) calculation using company state code vs customer state code.
- **Amount in Words (INR)** shown live in builder and printed invoice.

### Phase 2 — Invoice Detail & Printable A4 GST Tax Invoice
- Reusable `src/components/sales/invoice-print-view.tsx` component.
- Click any invoice row (or View/Print button) to inspect the complete GST Tax Invoice:
  - Seller & Buyer details (name, address, GSTIN, state).
  - Invoice metadata (number, date, due date, PO ref, vehicle #, mode).
  - Full line items table (HSN/SAC, qty, unit, rate, discount, taxable value, tax, total).
  - HSN-wise tax summary table.
  - CGST/SGST or IGST breakdown, freight, round-off, grand total, amount in words.
  - Payment status, paid amount, balance due, signatory block.
- Clean **Print / Save PDF** via browser print styles (`@media print`).

### Phase 3 — Payment Status, Quick Pay & Convert from Order/Dispatch
- `GET /api/v1/sales` enriched with `paid_amount`, `balance_due`, `due_on`, `payment_status`, full `lines`, and `company` header details.
- Invoices list upgraded with KPI strip (`Total Invoices`, `Total Billed`, `Collected`, `Balance Due`, `Overdue`), status filter chips, and status badges (`Paid`, `Partial`, `Unpaid`, `Overdue`).
- **Record Payment** modal right from any unpaid/partial invoice row or detail view (pre-filled with customer & exact remaining balance, posts to `/api/v1/finance`).
- **Import from Sales Order / Dispatch** selector inside the builder to pre-fill customer, reference, and items in one click.

### Phase 4 — Tracked Items & Credit Note Workflow
- Lot / batch / serial input shown automatically for tracked items inside the invoice builder.
- Direct **Credit Note** action link from any posted invoice detail view (`/app/s08-credit`).
- Updated local Sample Mode (`src/client/sample-mode.ts`) with rich multi-line Steel & Alloys sample invoices so preview mode demonstrates every feature immediately.

## 4. Safeguards Preserved
- Forced RLS, `inv_app` least-privilege grants, and parameterized SQL unchanged.
- `decimal.js` arithmetic (`m2` / `q6`) for all quantities, rates, discounts, taxes, and totals.
- Negative stock and recall-hold blocks preserved on `sell_now` stock movements.
- Zero new database migrations required — uses existing `inv.document`, `inv.doc_line`, `inv.tax_line`, `inv.open_amount`, and `inv.allocation` tables.

## 5. Enhancements Adopted from `my-gst-app`
1. **Last billed rate hint** per invoice line — when selecting an item for a customer you've billed before, shows a clickable chip (`Last billed: ₹240 · Use`) to apply their agreed rate in 1 tap.
2. **Live available stock check** per line in `Sell Now` mode — shows available stock right under each line and flags shortages (`Short by X`) before posting.
3. **Customer earlier dues banner** — shows total unpaid/overdue balance from earlier invoices and the combined total due after the new bill.
4. **WhatsApp Share & Copy Summary** — opens WhatsApp in a new tab with a sanitized phone number and clean formatted invoice summary (including earlier due if any).
5. **Tax-Inclusive / Tax-Exclusive toggle** — switch between rates excluding GST and rates already including GST (common in Indian wholesale/retail billing).
6. **Duplicate Invoice** — 1-click clone of any existing invoice into the builder for fast repeat orders.

