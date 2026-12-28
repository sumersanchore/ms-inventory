# Team Accounts, Role-Based Access (RBAC) & Owner Monitoring Dashboard — Plan

> **Status:** Planned (On Hold until core app functionality improvements are finished)  
> **Decision note:** Supersedes the earlier single-owner-only login rule in `AGENTS.md` once approved and implemented. Record final sign-off in `development/DECISIONS.md` before rollout.

---

## 1. Goal

1. Add **6 ready-made role profiles** (plus fixed dummy accounts for dev/testing only).
2. Let the **Owner** control **exactly which modules and actions** each employee can access.
3. Give the **Owner** one clear **Monitoring Dashboard** showing live business metrics, alerts, and team activity.

---

## 2. The 6 Role Profiles

| Role | Demo Profile | Allowed Modules | Hidden / Blocked |
|---|---|---|---|
| **Owner** | *Owner (Full Admin)* | Everything — all modules, team access, security, reports, billing & audit | Nothing |
| **Storekeeper** | *Suresh Solanki* | Stock, Transfers, Physical Count, Receive Goods (GRN), Labels/Scan, Tool Issue/Return | Prices, Profit Margins, Payments, Invoices, Settings, Team |
| **Purchase Manager** | *Ramesh Mehta* | Vendors, POs, Receive Goods, Bills, Reorder Alerts, Items (view) | Sales, Invoices, Profit Margins, Factory, Settings, Team |
| **Sales Manager** | *Priya Shah* | Customers, Quotes, Sales Orders, Dispatch, Invoices, Returns, Price Lists | Buying Costs, Vendor Bills, Profit Margins, Factory, Settings |
| **Production / QC** | *Vikram Desai* | Recipes (BOM), Work Orders, Issue/Consume/Output, Quality Inspection, Job Work, Tools | Financial Reports, Payments, Invoices, Settings, Team |
| **Accountant** | *Kiran Joshi* | Bills, Invoices, Payments, Expenses, Party Statements, Reports, Tax Settings (view) | Editing Stock, Factory Floor, Team & Security |

*Security rule:* Fixed dummy accounts must be gated behind a dev/testing environment flag (`DEMO_ACCOUNTS_ENABLED=true` or loopback preview) — never enabled with known passwords in live production.

---

## 3. Custom Access Control (Per Employee)

Built into **Team & Access** (extending `M10` Employees with a slide-over drawer using `WorkspaceKit`):

- **Role presets:** Picking a role auto-fills sensible default permissions in 1 click.
- **Module × Action permission matrix:**
  - **Modules:** `items`, `stock`, `purchases`, `sales`, `finance`, `production`, `job_work`, `tools`, `reports`, `settings`, `team`
  - **Actions:** `view`, `create`, `edit`, `approve`, `export`
- **Data privacy controls:**
  - `can_view_cost` — show or hide purchase costs & profit margins
  - `warehouse_ids` — optional restriction to assigned warehouse(s) only
- **Instant revoke:** Turning a member inactive immediately terminates access and blocks API requests.
- **Enforcement on both layers:**
  - **UI:** Sidebar links, workspace tabs, and action buttons hidden when not permitted.
  - **Server:** Every `/api/v1/*` route verifies permission server-side and returns `403` when denied.

---

## 4. Owner Monitoring Dashboard (`A05` Home)

- **Top KPI Strip:** Stock Value · Today's Sales · Open POs · Receivables (AR) · Payables (AP) · Low/Out Alerts.
- **Live Team Activity Feed:** Who did what and when (e.g., *Suresh received GRN-004*, *Priya created Invoice #12*, *Vikram closed Work Order #3*), filterable by employee and date.
- **Needs Attention Panel:** Low/out-of-stock items, pending QC holds, overdue payments, and in-transit transfers.
- **Active Team Panel:** Team members and roles (+ dev-only 1-click **Switch Demo Role** menu for fast testing without retyping passwords).

---

## 5. Planned Implementation Steps

1. **Additive Migration (`015_team_rbac.sql`)**
   - Create `inv.company_member` (`company_id`, `principal_id`, `employee_id`, `role`, `permissions jsonb`, `can_view_cost boolean`, `warehouse_ids uuid[]`, `active boolean`, timestamps).
   - Enable `FORCE ROW LEVEL SECURITY`, composite tenant FKs, and least-privilege `inv_app` grants.
   - Preserve existing owner access automatically (zero breaking change).
2. **Backend Auth & API**
   - Extend `requireOwnerCompany()` in `src/server/auth.ts` to resolve `role`, `permissions`, `can_view_cost`, and `warehouse_ids`.
   - Add `requirePermission(module, action)` helper and apply across `/api/v1/*` routes.
   - Add `/api/v1/team` (`GET`, `POST`, `PATCH`) for member & permission management and activity feed reads.
3. **Dev Demo Accounts**
   - Add safe dev-only seed script / switcher for the 6 fixed dummy profiles (real `scrypt`-hashed credentials inside `inv.principal`, gated by env flag).
4. **UI Integration**
   - Build **Team & Access** drawer/page using `src/components/workspace-kit.tsx`.
   - Filter sidebar & `PageHeader` workspace tabs dynamically by member permissions.
   - Upgrade `A05` Home with KPIs, Alerts, Active Team, and Live Activity feed.
5. **Verification**
   - Test every role in browser & API: allowed actions succeed, blocked routes return `403`, cost/margin hidden when `can_view_cost = false`.
   - Test cross-tenant isolation under `inv_app`, immediate disable/revoke, and full `npm run verify`.

---

## 6. Approved Product Defaults

- **Owner visibility:** Full visibility across all activities, audit trail, and costs.
- **Cost privacy:** Hidden from Storekeeper & Sales unless explicitly enabled per employee.
- **Demo testing:** Support both real email/password logins and a dev-only 1-click **Switch Demo Role** button in the profile menu.
