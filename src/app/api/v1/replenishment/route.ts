import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError, parseJsonBody, todayInTimezone } from "@/server/api";
import { newUuid, nextDocNumber } from "@/server/ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;
  try {
    const shortages = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const res = await client.query(
        `WITH avail AS (
           SELECT sk.item_id, l.warehouse_id, sum(b.qty - b.reserved) AS qty
           FROM inv.balance b
           JOIN inv.stock_key sk ON (sk.company_id, sk.id) = (b.company_id, b.key_id)
           JOIN inv.location l ON (l.company_id, l.id) = (b.company_id, b.location_id)
           WHERE b.company_id = $1 AND l.bucket = 'sellable'
           GROUP BY sk.item_id, l.warehouse_id
         )
         SELECT r.id, r.item_id, i.sku, i.name AS item_name, u.symbol AS unit_symbol,
                r.warehouse_id, w.name AS warehouse_name,
                r.reorder_level::text, r.target_level::text,
                coalesce(a.qty, 0)::text AS available_qty,
                greatest(r.target_level - coalesce(a.qty, 0), 0)::text AS suggested_qty,
                coalesce(r.preferred_supplier_id, p.preferred_supplier_id) AS supplier_id,
                sp.name AS supplier_name,
                coalesce(p.purchase_rate, 0)::text AS unit_rate
         FROM inv.reorder_rule r
         JOIN inv.item i ON (i.company_id, i.id) = (r.company_id, r.item_id)
         JOIN inv.unit u ON (u.company_id, u.id) = (i.company_id, i.base_unit_id)
         JOIN inv.warehouse w ON (w.company_id, w.id) = (r.company_id, r.warehouse_id)
         LEFT JOIN inv.item_profile p ON (p.company_id, p.item_id) = (r.company_id, r.item_id)
         LEFT JOIN inv.party sp ON (sp.company_id, sp.id) = (r.company_id, coalesce(r.preferred_supplier_id, p.preferred_supplier_id))
         LEFT JOIN avail a ON a.item_id = r.item_id AND a.warehouse_id = r.warehouse_id
         WHERE r.company_id = $1 AND coalesce(a.qty, 0) <= r.reorder_level
         ORDER BY i.name ASC`,
        [auth.session.companyId],
      );
      return res.rows;
    });
    return NextResponse.json({ ok: true, shortages });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.strictObject({
  items: z.array(z.strictObject({ itemId: z.string().uuid(), supplierId: z.string().uuid().optional().nullable(), qty: z.string(), rate: z.string() })).min(1),
});

export async function POST(req: NextRequest) {
  const auth = await requireOwnerCompany(req, { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  try {
    const out = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const grouped = new Map<string, typeof parsed.data.items>();
      for (const it of parsed.data.items) {
        const key = it.supplierId ?? "unassigned";
        grouped.set(key, [...(grouped.get(key) ?? []), it]);
      }
      const created: { id: string; number: string }[] = [];
      const day = todayInTimezone();
      for (const [supKey, lines] of grouped.entries()) {
        const docId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "purchase_order", day);
        await client.query(
          `INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, snapshot)
           VALUES ($1,$2,'purchase_order','draft',$3,$4,$5,$6::jsonb)`,
          [auth.session.companyId, docId, num, day, supKey === "unassigned" ? null : supKey, JSON.stringify({ source: "replenishment_i09" })],
        );
        for (let i = 0; i < lines.length; i++) {
          const l = lines[i]!;
          const item = (await client.query<{ base_unit_id: string }>("SELECT base_unit_id FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, l.itemId])).rows[0];
          if (!item) continue;
          await client.query(
            `INSERT INTO inv.doc_line (company_id, doc_id, pos, item_id, unit_id, entered, base_qty, factor, rate, net)
             VALUES ($1,$2,$3,$4,$5,$6,$6,1,$7,round($6::numeric * $7::numeric, 2))`,
            [auth.session.companyId, docId, i + 1, l.itemId, item.base_unit_id, l.qty, l.rate],
          );
        }
        created.push({ id: docId, number: num });
      }
      return { created };
    });
    return NextResponse.json({ ok: true, ...out }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
