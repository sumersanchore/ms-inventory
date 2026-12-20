import { NextRequest, NextResponse } from "next/server";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;

  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const [warehouses, locations, units, categories, brands, items, parties, employees, settings, openDocs] =
        await Promise.all([
          client.query("SELECT id, code, name, is_default, state_code, address FROM inv.warehouse WHERE company_id = $1 AND archived_at IS NULL ORDER BY is_default DESC, name ASC", [auth.session.companyId]),
          client.query("SELECT id, code, name, bucket, warehouse_id, party_id, employee_id, frozen_by_count_id FROM inv.location WHERE company_id = $1 AND archived_at IS NULL ORDER BY bucket, code", [auth.session.companyId]),
          client.query("SELECT id, symbol, places FROM inv.unit WHERE company_id = $1 ORDER BY symbol ASC", [auth.session.companyId]),
          client.query("SELECT id, name, parent_id FROM inv.category WHERE company_id = $1 AND archived_at IS NULL ORDER BY name ASC", [auth.session.companyId]),
          client.query("SELECT id, name FROM inv.brand WHERE company_id = $1 AND archived_at IS NULL ORDER BY name ASC", [auth.session.companyId]),
          client.query(
            `SELECT i.id, i.sku, i.name, i.kind, i.tracking, i.base_unit_id, i.version::text,
                    u.symbol AS unit_symbol, u.places AS unit_places,
                    p.purchase_rate::text, p.sales_rate::text, p.tax_rate::text, p.hsn_sac,
                    coalesce(ic.owned, 0)::text AS owned_qty, coalesce(ic.carrying, 0)::text AS carrying_value
             FROM inv.item i
             JOIN inv.unit u ON (u.company_id, u.id) = (i.company_id, i.base_unit_id)
             LEFT JOIN inv.item_profile p ON (p.company_id, p.item_id) = (i.company_id, i.id)
             LEFT JOIN inv.item_cost ic ON (ic.company_id, ic.item_id) = (i.company_id, i.id)
             WHERE i.company_id = $1 AND i.archived_at IS NULL
             ORDER BY i.name ASC LIMIT 500`,
            [auth.session.companyId],
          ),
          client.query("SELECT id, name, customer, supplier, gstin, credit_days, version::text FROM inv.party WHERE company_id = $1 AND archived_at IS NULL ORDER BY name ASC LIMIT 500", [auth.session.companyId]),
          client.query("SELECT id, code, name, department, designation FROM inv.employee WHERE company_id = $1 AND inactive_at IS NULL ORDER BY name ASC", [auth.session.companyId]),
          client.query("SELECT * FROM inv.company_settings WHERE company_id = $1", [auth.session.companyId]),
          client.query(
            `SELECT id, kind, state, number, business_date::text, party_id, version::text, snapshot
             FROM inv.document WHERE company_id = $1 AND state NOT IN ('cancelled')
             ORDER BY business_date DESC, id DESC LIMIT 200`,
            [auth.session.companyId],
          ),
        ]);
      return {
        companyId: auth.session.companyId,
        legalName: auth.session.legalName,
        warehouses: warehouses.rows,
        locations: locations.rows,
        units: units.rows,
        categories: categories.rows,
        brands: brands.rows,
        items: items.rows,
        parties: parties.rows,
        employees: employees.rows,
        settings: settings.rows[0] ?? null,
        recentDocs: openDocs.rows,
      };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}
