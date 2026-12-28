# App Improvements Roadmap

Audit and phased implementation list for usability gaps and real-world manufacturing/trading workflows across MS Inventory.

## Priority Order & Status

| # | Area | Scope | Status |
| --- | --- | --- | --- |
| 1 | **Company, Tax, Bank & UPI (`c03-tax`)** | Add Address, Pin Code, Phone, Email, Numeric GST State Code dropdown (`01–38`), Bank Account / IFSC / Branch, UPI ID, and Default Invoice Terms. Render Bank & UPI directly on printed A4 invoices. | Done |
| 2 | **Party Statements (`f03-statement`)** | Add party filter, side filter chips (`AR`/`AP`/`Credit`), aging summary (`0–30 / 31–60 / 61–90 / 90+` days), running balance, Print/PDF button, and WhatsApp share. | Done |
| 3 | **Multi-Ingredient BOM (`w01-recipe`)** | Support dynamic add/remove of multiple raw material ingredients per production recipe instead of only 1 ingredient. | Done |
| 4 | **Multi-Item Trade Forms** | Upgraded `s01-quote`, `s02-order`, and `p01-order` with shared `MultiLineEditor` (`src/components/trade/multi-line-editor.tsx`) for multiple line items with auto-rate & GST %. | Done (Quotes, SO, PO) |
| 5 | **Printable Docs Suite** | Split-pane A4 Print Preview studio + WhatsApp Share now live on **Invoices (`s06`)**, **Quotations (`s01`)**, **Sales Orders (`s02`)**, and **Purchase Orders (`p01`)**. | Done (Core Trade) |
| 6 | **One-Click Flow & Cancel/Reverse** | Add `Quote → SO → Dispatch` and `PO → GRN → Bill` import flows, plus safe audited Cancel/Reverse actions on posted sales/purchase/job-work docs. | Queued |
| 7 | **Searchable Comboboxes & Sample Sandbox** | Local Sample Mode now supports full read/write browser sandbox across Sales, Purchases, Finance, Stock, Factory, Items & Contacts (zero DB writes). Searchable comboboxes still queued. | Partial (Sandbox Done) |
| 8 | **Team Accounts & RBAC** | Multi-user profiles, granular feature permissions, and owner monitoring dashboard (see `development/TEAM-RBAC-AND-DASHBOARD-PLAN.md`). | Planned |

## Notes
- Zero new database migrations needed for Items 1–3 (Bank, UPI, and Terms are stored inside `inv.company_settings.preferences` JSONB).
- All existing forced RLS policies, `inv_app` least-privilege grants, and `decimal.js` arithmetic remain intact.
