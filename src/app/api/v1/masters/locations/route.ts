import {occupancy} from "@/server/catalog/locations"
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
      const [warehouses, locations] = await Promise.all([
        client.query(
          occupancy+" order by w.is_default desc,w.name",
          [auth.session.companyId],
        ),
        client.query(
          `SELECT l.id, l.code, l.name, l.bucket, l.warehouse_id, w.name AS warehouse_name,
                  l.zone,l.rack,l.shelf,l.bin_code,l.frozen_by_count_id, l.archived_at,
                  coalesce(sum(b.qty), 0)::text AS total_qty
           FROM inv.location l
           LEFT JOIN inv.warehouse w ON (w.company_id, w.id) = (l.company_id, l.warehouse_id)
           LEFT JOIN inv.balance b ON (b.company_id, b.location_id) = (l.company_id, l.id)
           WHERE l.company_id = $1
           GROUP BY l.company_id,l.id, w.name
           ORDER BY l.bucket, l.code`,
          [auth.session.companyId],
        ),
      ]);
      return { warehouses: warehouses.rows, locations: locations.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}
export { locations as POST } from "@/server/catalog/locations"
