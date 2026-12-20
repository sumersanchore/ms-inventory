import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError, parseJsonBody } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;
  const lookup = (req.nextUrl.searchParams.get("code") ?? "").trim();

  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      if (lookup) {
        const hit = await client.query(
          `SELECT i.id, i.sku, i.name, u.symbol AS unit_symbol,
                  coalesce(ic.owned, 0)::text AS owned_qty,
                  (SELECT bc.code FROM inv.barcode bc WHERE bc.company_id = i.company_id AND bc.item_id = i.id LIMIT 1) AS barcode
           FROM inv.item i
           JOIN inv.unit u ON (u.company_id, u.id) = (i.company_id, i.base_unit_id)
           LEFT JOIN inv.item_cost ic ON (ic.company_id, ic.item_id) = (i.company_id, i.id)
           LEFT JOIN inv.barcode b ON (b.company_id, b.item_id) = (i.company_id, i.id)
           WHERE i.company_id = $1 AND (lower(i.sku) = lower($2) OR lower(coalesce(b.code,'')) = lower($2))
           LIMIT 1`,
          [auth.session.companyId, lookup],
        );
        return { match: hit.rows[0] ?? null };
      }
      const [templates, items] = await Promise.all([
        client.query("SELECT * FROM inv.label_template WHERE company_id = $1 ORDER BY is_default DESC, name ASC", [auth.session.companyId]),
        client.query(
          `SELECT i.id, i.sku, i.name, u.symbol AS unit_symbol,
                  coalesce((SELECT bc.code FROM inv.barcode bc WHERE bc.company_id = i.company_id AND bc.item_id = i.id LIMIT 1), i.sku) AS code
           FROM inv.item i JOIN inv.unit u ON (u.company_id, u.id) = (i.company_id, i.base_unit_id)
           WHERE i.company_id = $1 AND i.archived_at IS NULL ORDER BY i.name ASC LIMIT 200`,
          [auth.session.companyId],
        ),
      ]);
      return { templates: templates.rows, items: items.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.strictObject({
  name: z.string().trim().min(2).max(80),
  symbology: z.enum(["qr", "code128"]).default("qr"),
  widthMm: z.coerce.number().int().min(20).max(210).default(50),
  heightMm: z.coerce.number().int().min(15).max(297).default(30),
});

export async function POST(req: NextRequest) {
  const auth = await requireOwnerCompany(req, { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;
  try {
    const out = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const ins = await client.query<{ id: string }>(
        `INSERT INTO inv.label_template (company_id, name, symbology, width_mm, height_mm)
         VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [auth.session.companyId, parsed.data.name, parsed.data.symbology, parsed.data.widthMm, parsed.data.heightMm],
      );
      return { id: ins.rows[0]!.id };
    });
    return NextResponse.json({ ok: true, ...out }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
