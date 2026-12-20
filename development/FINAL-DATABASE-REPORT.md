# Final Database Report

This earlier audit is retained for provenance. The [current root npm handoff](handoffs/phase-01.md) records the locally reproduced checks, current security gates and release limits.

**Engine Verified:** PostgreSQL `17.12` (Supabase, TLS enabled)
**Runtime Role:** `inv_app` (`NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, `NOBYPASSRLS`)
**Migration Role:** Separate owner credential (`MIGRATION_DATABASE_URL`) stored only in `.env`

## Applied Migrations (001–009)
- `001_core.sql` — Core multi-tenant `inv` schema, forced RLS, composite tenant FKs, append-only triggers (`movement`, `change_set`, `command_receipt`, `audit_event`, `wip_entry`, `allocation`)
- `002_quick.sql` — `inv.quick_v1` atomic posting function
- `003_runtime_grants.sql` — Least-privilege grants for `inv_app` (SELECT/INSERT on immutable journals, never TRUNCATE)
- `004_phase01_identity.sql` — `principal`, `principal_session`, `email_verification`, `password_reset`, `auth_rate_limit`, `company_settings` (FORCE RLS), `onboarding_submission`, `inv.resolve_owner_company()`
- `005_phase02_masters.sql` — `category`, `brand`, `attribute_def`, `variant_group`, `item_profile`, `reorder_rule`, `party_address`, `price_list`, `price_tier`, `import_batch`, `import_row`, `label_template`
- `006_phase03_inventory.sql` — `count_session`, `count_scope`, `count_line`, `lot_recall`, `saved_report`, `export_job`
- `007_phase04_06_trade_finance.sql` — `inspection_split`, `external_supply`, `shipment`, `package_line`, `tax_line`, `payment_detail`, `expense_category`, `cost_link`
- `008_phase07_08_factory_tools.sql` — `run_material`, `genealogy`, `job_terms`, `tool_service`
- `009_phase09_10_platform.sql` — `notification_rule`, `notification_delivery`, `tax_code_version`, `invoice_series`, `owner_transfer`, `retention_hold`, `ticket`, `support_grant`, plus isolated `inv_staff` schema and dynamic `FORCE RLS` + least-privilege grants across all `inv.*` tables

## Live Verification Evidence (Rolled Back Cleanly)
- `PASS: Runtime role is inv_app with NOBYPASSRLS`
- `PASS: Forced RLS isolates Company A and Company B`
- `PASS: X06 receipt 10, replay dedupe, issue 3 -> 7.000000, over-issue conflict`
- `PASS: X02/F01 ₹1000 bill -> ₹600 payment leaves ₹400 -> reversal restores ₹1000`
- `PASS: X09 unique partial index blocks duplicate active tool checkout`
- `PASS: dev-docs/verification/reconcile.sql returned 0 discrepant rows`
- `PASS: inv_staff.list_companies_metadata() verified`
- `PASS: inv.movement is strictly append-only (UPDATE denied)`
