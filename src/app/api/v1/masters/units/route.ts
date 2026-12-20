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
      const [units, conversions] = await Promise.all([
        client.query("SELECT id, display_name, symbol, places FROM inv.unit WHERE company_id = $1 ORDER BY symbol ASC", [auth.session.companyId]),
        client.query(
          `SELECT iu.item_id, i.sku, i.name AS item_name, iu.unit_id, u.symbol AS unit_symbol,
                  bu.symbol AS base_unit_symbol, iu.measured, iu.factor::text
           FROM inv.item_unit iu
           JOIN inv.item i ON (i.company_id, i.id) = (iu.company_id, iu.item_id)
           JOIN inv.unit u ON (u.company_id, u.id) = (iu.company_id, iu.unit_id)
           JOIN inv.unit bu ON (bu.company_id, bu.id) = (i.company_id, i.base_unit_id)
           WHERE iu.company_id = $1
           ORDER BY i.name ASC, u.symbol ASC`,
          [auth.session.companyId],
        ),
      ]);
      return { units: units.rows, conversions: conversions.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}
export { units as POST } from "@/server/catalog/config"
