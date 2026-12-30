# App Improvements Roadmap

Audit and phased implementation list for usability gaps and real-world manufacturing/trading workflows across MS Inventory.

## Priority Order & Status

| # | Area | Scope | Status |
| --- | --- | --- | --- |
| 1 | **Company, Tax, Bank & UPI (`c03-tax`)** | Add Address, Pin Code, Phone, Email, Numeric GST State Code dropdown (`01–38`), Bank Account / IFSC / Branch, UPI ID, and Default Invoice Terms. Render Bank & UPI directly on printed A4 invoices. | Done |
| 2 | **Party Statements (`f03-statement`)** | Add party filter, side filter chips (`AR`/`AP`/`Credit`), aging summary (`0–30 / 31–60 / 61–90 / 90+` days), running balance, Print/PDF button, and WhatsApp share. | Done |
| 3 | **Multi-Ingredient BOM (`w01-recipe`)** | Support dynamic add/remove of multiple raw material ingredients per production recipe instead of only 1 ingredient. | Done |
| 4 | **Multi-Item Trade Forms** | Upgraded `s01-quote`, `s02-order`, and `p01-order` with shared `MultiLineEditor` (`src/components/trade/multi-line-editor.tsx`) for multiple line items with auto-rate & GST %. | Done (Quotes, SO, PO) |
| 5 | **Printable Docs Suite** | Split-pane A4 Print Preview studio + WhatsApp Share now live on **Invoices (`s06`)**, **Quotations (`s01`)**, **Sales Orders (`s02`)**, **Purchase Orders (`p01`)**, **Delivery Challans (`s05`)**, and **Job Work Challans (`j01`)**. | Done |
| 6 | **One-Click Flow & Cancel/Reverse** | Added 1-click **Quote → SO** conversion (`s01`), **SO/Dispatch → Invoice** import (`s06`), and safe audited **Cancel** action (`doc_cancel`) across Invoices, Quotes, Sales Orders, and Purchase Orders (blocks cancel if payments are allocated; works in Sample Mode too). | Done |
| 7 | **Searchable Comboboxes & Sample Sandbox** | Built reusable `SearchableSelect` combobox (`src/components/ui/searchable-select.tsx`) wired into `MultiLineEditor` (Quotes, SO, PO). Full local Sample Mode sandbox across Sales, Purchases, Finance, Stock, Factory, Items & Contacts. | Done |
| 8 | **Team Accounts & RBAC** | Multi-user profiles, granular feature permissions, live role preview switcher, and owner monitoring dashboard (see `development/TEAM-RBAC-AND-DASHBOARD-PLAN.md`). | Done |

## Notes
- Zero new database migrations needed for Items 1–3 (Bank, UPI, and Terms are stored inside `inv.company_settings.preferences` JSONB).
- All existing forced RLS policies, `inv_app` least-privilege grants, and `decimal.js` arithmetic remain intact.
