import { NextRequest, NextResponse } from "next/server";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  const warehouseId = req.nextUrl.searchParams.get("warehouseId") || null;

  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const res = await client.query(
        `SELECT i.id AS item_id, i.sku, i.name, i.kind, i.tracking, u.symbol AS unit_symbol,
                sk.id AS key_id, sk.code AS tracking_code, sk.blocked, sk.expires_on::text,
                l.id AS location_id, l.code AS location_code, l.name AS location_name, l.bucket,
                w.name AS warehouse_name,
                b.qty::text, b.reserved::text, (b.qty - b.reserved)::text AS available,
                coalesce(ic.owned, 0)::text AS owned_qty,
                coalesce(ic.carrying, 0)::text AS carrying_value,
                CASE WHEN coalesce(ic.owned, 0) > 0 THEN round(ic.carrying / ic.owned, 6)::text ELSE '0' END AS avg_cost
         FROM inv.balance b
         JOIN inv.stock_key sk ON (sk.company_id, sk.id) = (b.company_id, b.key_id)
         JOIN inv.item i ON (i.company_id, i.id) = (sk.company_id, sk.item_id)
         JOIN inv.unit u ON (u.company_id, u.id) = (i.company_id, i.base_unit_id)
         JOIN inv.location l ON (l.company_id, l.id) = (b.company_id, b.location_id)
         LEFT JOIN inv.warehouse w ON (w.company_id, w.id) = (l.company_id, l.warehouse_id)
         LEFT JOIN inv.item_cost ic ON (ic.company_id, ic.item_id) = (i.company_id, i.id)
         WHERE b.company_id = $1 AND b.qty <> 0
           AND ($2::uuid IS NULL OR l.warehouse_id = $2::uuid)
           AND ($3 = '' OR i.sku ILIKE '%' || $3 || '%' OR i.name ILIKE '%' || $3 || '%' OR sk.code ILIKE '%' || $3 || '%')
         ORDER BY i.name ASC, l.bucket, l.code`,
        [auth.session.companyId, warehouseId, q],
      );
      return { balances: res.rows, asOf: new Date().toISOString() };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}
