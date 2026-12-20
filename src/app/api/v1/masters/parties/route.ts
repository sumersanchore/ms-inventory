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
      const parties = await client.query(
        `SELECT p.gst_status,(select json_agg(o) from (select doc.number,a.side,a.amount-coalesce((select sum(case when x.voids is null then x.amount else -x.amount end) from inv.allocation x where x.company_id=a.company_id and a.doc_id in (x.debit_doc,x.credit_doc)),0) as balance from inv.open_amount a join inv.document doc on (doc.company_id,doc.id)=(a.company_id,a.doc_id) where a.company_id=p.company_id and a.party_id=p.id and a.side in ('AR','AP')) o where balance>0) dues,p.id,p.code, p.name, p.customer, p.supplier, p.gstin, p.pan, p.phone, p.email,
                p.credit_days, p.credit_limit::text, p.payment_terms, p.version::text,
                (SELECT json_agg(json_build_object('kind',a.kind,'label', a.label, 'line1', a.line1, 'city', a.city, 'state_code', a.state_code, 'pin_code', a.pin_code))
                 FROM inv.party_address a WHERE a.company_id = p.company_id AND a.party_id = p.id) AS addresses
         FROM inv.party p WHERE p.company_id = $1 AND p.archived_at IS NULL ORDER BY p.name ASC`,
        [auth.session.companyId],
      );
      return { parties: parties.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}
export { parties as POST } from "@/server/catalog/masters";
