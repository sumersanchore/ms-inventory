import { NextRequest, NextResponse } from "next/server";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;

  const itemId = req.nextUrl.searchParams.get("itemId") || null;
  const locationId = req.nextUrl.searchParams.get("locationId") || null;
  const fromDate = req.nextUrl.searchParams.get("from") || null;
  const toDate = req.nextUrl.searchParams.get("to") || null;

  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const res = await client.query(
        `SELECT m.rev::text, m.leg, m.delta::text, m.value_delta::text,
                i.id AS item_id, i.sku, i.name AS item_name, u.symbol AS unit_symbol,
                sk.code AS tracking_code,
                l.code AS location_code, l.bucket,
                d.id AS doc_id, d.kind AS doc_kind, d.number AS doc_number, d.business_date::text,
                d.snapshot->>'reason' AS reason,
                cs.occurred_at
         FROM inv.movement m
         JOIN inv.change_set cs ON (cs.company_id, cs.rev) = (m.company_id, m.rev)
         JOIN inv.item i ON (i.company_id, i.id) = (m.company_id, m.item_id)
         JOIN inv.unit u ON (u.company_id, u.id) = (i.company_id, i.base_unit_id)
         JOIN inv.stock_key sk ON (sk.company_id, sk.id) = (m.company_id, m.key_id)
         JOIN inv.location l ON (l.company_id, l.id) = (m.company_id, m.location_id)
         JOIN inv.doc_line dl ON (dl.company_id, dl.id) = (m.company_id, m.line_id)
         JOIN inv.document d ON (d.company_id, d.id) = (dl.company_id, dl.doc_id)
         WHERE m.company_id = $1
           AND ($2::uuid IS NULL OR m.item_id = $2::uuid)
           AND ($3::uuid IS NULL OR m.location_id = $3::uuid)
           AND ($4::date IS NULL OR d.business_date >= $4::date)
           AND ($5::date IS NULL OR d.business_date <= $5::date)
         ORDER BY m.rev DESC, m.leg DESC
         LIMIT 500`,
        [auth.session.companyId, itemId, locationId, fromDate, toDate],
      );
      return { ledger: res.rows, asOf: new Date().toISOString() };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}
