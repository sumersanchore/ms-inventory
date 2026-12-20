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
      const [lists, tiers] = await Promise.all([
        client.query(
          `SELECT pl.*, p.name AS party_name
           FROM inv.price_list pl
           LEFT JOIN inv.party p ON (p.company_id, p.id) = (pl.company_id, pl.party_id)
           WHERE pl.company_id = $1 ORDER BY pl.name ASC`,
          [auth.session.companyId],
        ),
        client.query(
          `SELECT pt.id, pt.price_list_id, pl.name AS list_name, pt.item_id, i.sku, i.name AS item_name,
                  u.symbol AS unit_symbol, pt.min_qty::text, pt.rate::text, pt.discount_pct::text
           FROM inv.price_tier pt
           JOIN inv.price_list pl ON (pl.company_id, pl.id) = (pt.company_id, pt.price_list_id)
           JOIN inv.item i ON (i.company_id, i.id) = (pt.company_id, pt.item_id)
           JOIN inv.unit u ON (u.company_id, u.id) = (pt.company_id, pt.unit_id)
           WHERE pt.company_id = $1 ORDER BY pl.name, i.name, pt.min_qty`,
          [auth.session.companyId],
        ),
      ]);
      return { priceLists: lists.rows, tiers: tiers.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}
export { prices as POST } from "@/server/catalog/pricing"
