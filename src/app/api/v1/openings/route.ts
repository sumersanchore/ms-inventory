import { NextRequest, NextResponse } from "next/server";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError } from "@/server/api";
export { openings as POST } from "@/server/catalog/opening";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;
  try {
    const docs = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const res = await client.query(
        `SELECT d.id,d.snapshot,d.number, d.business_date::text, d.state, d.posted_at,
                coalesce(sum(dl.base_qty), 0)::text AS total_qty,
                coalesce(sum(round(dl.base_qty * coalesce(dl.rate, 0),6)), 0)::text AS total_value, d.snapshot->>'kind' as basis, d.snapshot->>'unit' as unit, d.snapshot->>'amount' as unpaid,d.snapshot->>'party' as party_name
         FROM inv.document d
         LEFT JOIN inv.doc_line dl ON (dl.company_id, dl.doc_id) = (d.company_id, d.id)
         WHERE d.company_id = $1 AND d.kind = 'opening'
         GROUP BY d.company_id,d.id ORDER BY d.posted_at DESC NULLS LAST LIMIT 50`,
        [auth.session.companyId],
      );
      return res.rows;
    });
    return NextResponse.json({ ok: true, openings: docs });
  } catch (err) {
    return handleApiError(err);
  }
}
