import { NextRequest, NextResponse } from "next/server";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;

  const warehouseId = req.nextUrl.searchParams.get("warehouseId");

  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const [
        streamRes,
        costRes,
        stockAggRes,
        lowStockRes,
        outOfStockRes,
        pendingPoRes,
        pendingSoRes,
        pendingJwRes,
        overdueToolsRes,
        recentDocsRes,
        trendRes,
      ] = await Promise.all([
        client.query<{ head: string; generation: string }>(
          "SELECT head::text, generation::text FROM inv.stream WHERE company_id = $1",
          [auth.session.companyId],
        ),
        client.query<{ total_value: string; sku_count: string }>(
          `SELECT coalesce(sum(carrying), 0)::text AS total_value,
                  count(*) FILTER (WHERE owned > 0)::text AS sku_count
           FROM inv.item_cost WHERE company_id = $1`,
          [auth.session.companyId],
        ),
        client.query<{ available: string; reserved: string; held: string; transit: string; vendor_held: string }>(
          `SELECT
             coalesce(sum(b.qty - b.reserved) FILTER (WHERE l.bucket = 'sellable'), 0)::text AS available,
             coalesce(sum(b.reserved) FILTER (WHERE l.bucket = 'sellable'), 0)::text AS reserved,
             coalesce(sum(b.qty) FILTER (WHERE l.bucket = 'hold'), 0)::text AS held,
             coalesce(sum(b.qty) FILTER (WHERE l.bucket = 'transit'), 0)::text AS transit,
             coalesce(sum(b.qty) FILTER (WHERE l.bucket = 'vendor'), 0)::text AS vendor_held
           FROM inv.balance b
           JOIN inv.location l ON (l.company_id, l.id) = (b.company_id, b.location_id)
           WHERE b.company_id = $1
             AND ($2::uuid IS NULL OR l.warehouse_id = $2::uuid)`,
          [auth.session.companyId, warehouseId || null],
        ),
        client.query<{ c: string }>(
          `WITH avail AS (
             SELECT sk.item_id, l.warehouse_id, sum(b.qty - b.reserved) AS qty
             FROM inv.balance b
             JOIN inv.stock_key sk ON (sk.company_id, sk.id) = (b.company_id, b.key_id)
             JOIN inv.location l ON (l.company_id, l.id) = (b.company_id, b.location_id)
             WHERE b.company_id = $1 AND l.bucket = 'sellable'
             GROUP BY sk.item_id, l.warehouse_id
           )
           SELECT count(*)::text AS c
           FROM inv.reorder_rule r
           LEFT JOIN avail a ON a.item_id = r.item_id AND a.warehouse_id = r.warehouse_id
           WHERE r.company_id = $1 AND coalesce(a.qty, 0) > 0 AND coalesce(a.qty, 0) <= r.reorder_level`,
          [auth.session.companyId],
        ),
        client.query<{ c: string }>(
          `SELECT count(*)::text AS c
           FROM inv.item i
           LEFT JOIN inv.item_cost ic ON (ic.company_id, ic.item_id) = (i.company_id, i.id)
           WHERE i.company_id = $1 AND i.archived_at IS NULL AND coalesce(ic.owned, 0) = 0`,
          [auth.session.companyId],
        ),
        client.query<{ c: string }>(
          "SELECT count(*)::text AS c FROM inv.document WHERE company_id = $1 AND kind = 'purchase_order' AND state IN ('confirmed','partial')",
          [auth.session.companyId],
        ),
        client.query<{ c: string }>(
          "SELECT count(*)::text AS c FROM inv.document WHERE company_id = $1 AND kind = 'sale_order' AND state IN ('confirmed','partial')",
          [auth.session.companyId],
        ),
        client.query<{ c: string }>(
          "SELECT count(*)::text AS c FROM inv.job_terms WHERE company_id = $1 AND closed_at IS NULL",
          [auth.session.companyId],
        ),
        client.query<{ c: string }>(
          "SELECT count(*)::text AS c FROM inv.checkout WHERE company_id = $1 AND return_doc IS NULL AND due_on < current_date",
          [auth.session.companyId],
        ),
        client.query<{ id: string; kind: string; state: string; number: string | null; business_date: string; party_name: string | null }>(
          `SELECT d.id, d.kind, d.state, d.number, d.business_date::text, p.name AS party_name
           FROM inv.document d
           LEFT JOIN inv.party p ON (p.company_id, p.id) = (d.company_id, d.party_id)
           WHERE d.company_id = $1
           ORDER BY d.posted_at DESC NULLS LAST, d.business_date DESC, d.id DESC
           LIMIT 10`,
          [auth.session.companyId],
        ),
        client.query<{ day: string; inward_value: string; outward_value: string }>(
          `SELECT d.business_date::text AS day,
                  coalesce(sum(m.value_delta) FILTER (WHERE m.delta > 0), 0)::text AS inward_value,
                  coalesce(sum(abs(m.value_delta)) FILTER (WHERE m.delta < 0), 0)::text AS outward_value
           FROM inv.movement m
           JOIN inv.doc_line dl ON (dl.company_id, dl.id) = (m.company_id, m.line_id)
           JOIN inv.document d ON (d.company_id, d.id) = (dl.company_id, dl.doc_id)
           WHERE m.company_id = $1 AND d.business_date >= current_date - interval '14 days'
           GROUP BY d.business_date
           ORDER BY d.business_date ASC`,
          [auth.session.companyId],
        ),
      ]);

      return {
        asOf: new Date().toISOString(),
        rev: streamRes.rows[0]?.head ?? "0",
        generation: streamRes.rows[0]?.generation ?? null,
        kpis: {
          inventoryValue: costRes.rows[0]?.total_value ?? "0",
          activeStockedSkus: Number(costRes.rows[0]?.sku_count ?? 0),
          availableQty: stockAggRes.rows[0]?.available ?? "0",
          reservedQty: stockAggRes.rows[0]?.reserved ?? "0",
          holdQty: stockAggRes.rows[0]?.held ?? "0",
          transitQty: stockAggRes.rows[0]?.transit ?? "0",
          vendorHeldQty: stockAggRes.rows[0]?.vendor_held ?? "0",
          lowStockCount: Number(lowStockRes.rows[0]?.c ?? 0),
          outOfStockCount: Number(outOfStockRes.rows[0]?.c ?? 0),
          pendingPurchaseOrders: Number(pendingPoRes.rows[0]?.c ?? 0),
          pendingSalesOrders: Number(pendingSoRes.rows[0]?.c ?? 0),
          pendingJobWork: Number(pendingJwRes.rows[0]?.c ?? 0),
          overdueToolReturns: Number(overdueToolsRes.rows[0]?.c ?? 0),
        },
        recentDocuments: recentDocsRes.rows,
        movementTrend: trendRes.rows,
      };
    });

    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}
