import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError, parseJsonBody } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;
  const code = (req.nextUrl.searchParams.get("code") ?? "").trim();

  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const [keys, recalls] = await Promise.all([
        client.query(
          `SELECT sk.id, sk.mode, sk.code, sk.expires_on::text, sk.blocked,
                  i.sku, i.name AS item_name,
                  coalesce((SELECT sum(b.qty) FROM inv.balance b WHERE b.company_id = sk.company_id AND b.key_id = sk.id), 0)::text AS total_qty
           FROM inv.stock_key sk
           JOIN inv.item i ON (i.company_id, i.id) = (sk.company_id, sk.item_id)
           WHERE sk.company_id = $1 AND sk.mode <> 'none'
             AND ($2 = '' OR sk.code ILIKE '%' || $2 || '%' OR i.sku ILIKE '%' || $2 || '%')
           ORDER BY sk.blocked DESC, i.name ASC LIMIT 200`,
          [auth.session.companyId, code],
        ),
        client.query(
          `SELECT lr.id, lr.action, lr.reason, lr.created_at, sk.code, i.sku, i.name AS item_name
           FROM inv.lot_recall lr
           JOIN inv.stock_key sk ON (sk.company_id, sk.id) = (lr.company_id, lr.key_id)
           JOIN inv.item i ON (i.company_id, i.id) = (sk.company_id, sk.item_id)
           WHERE lr.company_id = $1 ORDER BY lr.created_at DESC LIMIT 50`,
          [auth.session.companyId],
        ),
      ]);
      return { keys: keys.rows, recalls: recalls.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.strictObject({
  keyId: z.string().uuid(),
  action: z.enum(["hold", "recall", "release"]),
  reason: z.string().trim().min(2).max(300),
});

export async function POST(req: NextRequest) {
  const auth = await requireOwnerCompany(req, { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  try {
    await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const blocked = parsed.data.action !== "release";
      await client.query("UPDATE inv.stock_key SET blocked = $3 WHERE company_id = $1 AND id = $2", [auth.session.companyId, parsed.data.keyId, blocked]);
      await client.query(
        `INSERT INTO inv.lot_recall (company_id, key_id, action, reason, created_by)
         VALUES ($1,$2,$3,$4,$5)`,
        [auth.session.companyId, parsed.data.keyId, parsed.data.action, parsed.data.reason, auth.session.principalId],
      );
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
