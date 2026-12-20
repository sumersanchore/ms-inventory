import { NextRequest, NextResponse } from "next/server";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import {handleApiError} from "@/server/api"

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;
  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const [items, groups, reorderRules] = await Promise.all([
        client.query(
          `SELECT i.id, i.sku, i.name, i.kind, i.base_unit_id, i.tracking, i.specs, i.version::text,
                  u.symbol AS unit_symbol, u.places AS unit_places,
                  p.category_id, c.name AS category_name,
                  p.brand_id, b.name AS brand_name,
                  p.tax_code,p.dimensions,exists(select from inv.movement m where m.company_id=i.company_id and m.item_id=i.id) posted,(select dl.rate from inv.doc_line dl join inv.document doc on doc.company_id=dl.company_id and doc.id=dl.doc_id where dl.company_id=i.company_id and dl.item_id=i.id and doc.kind in ('purchase_bill','grn') and doc.state='posted' order by doc.posted_at desc limit 1) last_cost,p.variant_group_id, p.hsn_sac, p.tax_rate::text,
                  p.purchase_rate::text, p.sales_rate::text, p.mrp::text,
                  p.preferred_supplier_id, sp.name AS supplier_name,
                  p.lead_time_days, p.min_order_qty::text, p.description,
                  coalesce(ic.owned, 0)::text AS owned_qty,
                  coalesce(ic.carrying, 0)::text AS carrying_value,
                  (SELECT bc.code FROM inv.barcode bc WHERE bc.company_id = i.company_id AND bc.item_id = i.id and bc.unit_id=i.base_unit_id LIMIT 1) AS barcode
           FROM inv.item i
           JOIN inv.unit u ON (u.company_id, u.id) = (i.company_id, i.base_unit_id)
           LEFT JOIN inv.item_profile p ON (p.company_id, p.item_id) = (i.company_id, i.id)
           LEFT JOIN inv.category c ON (c.company_id, c.id) = (p.company_id, p.category_id)
           LEFT JOIN inv.brand b ON (b.company_id, b.id) = (p.company_id, p.brand_id)
           LEFT JOIN inv.party sp ON (sp.company_id, sp.id) = (p.company_id, p.preferred_supplier_id)
           LEFT JOIN inv.item_cost ic ON (ic.company_id, ic.item_id) = (i.company_id, i.id)
           WHERE i.company_id = $1 AND i.archived_at IS NULL
           ORDER BY i.name ASC `,
          [auth.session.companyId],
        ),
        client.query(
          `SELECT g.id, g.name, g.axes, g.base_unit_id, u.symbol AS unit_symbol,
                  (SELECT count(*)::int FROM inv.item_profile p WHERE p.company_id = g.company_id AND p.variant_group_id = g.id) AS variant_count
           FROM inv.variant_group g
           JOIN inv.unit u ON (u.company_id, u.id) = (g.company_id, g.base_unit_id)
           WHERE g.company_id = $1 ORDER BY g.name ASC`,
          [auth.session.companyId],
        ),
        client.query(
          `SELECT r.id, r.item_id, i.sku, i.name AS item_name, r.warehouse_id, w.name AS warehouse_name,
                  r.reorder_level::text, r.target_level::text, r.safety_stock::text, r.preferred_supplier_id
           FROM inv.reorder_rule r
           JOIN inv.item i ON (i.company_id, i.id) = (r.company_id, r.item_id)
           JOIN inv.warehouse w ON (w.company_id, w.id) = (r.company_id, r.warehouse_id)
           WHERE r.company_id = $1 ORDER BY i.name ASC`,
          [auth.session.companyId],
        ),
      ]);
      return { items: items.rows, groups: groups.rows, reorderRules: reorderRules.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}
export { items as POST } from "@/server/catalog/masters"
