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
      const [categories, brands, attributes] = await Promise.all([
        client.query(
          `SELECT c.id, c.name, c.version,c.parent_id, c.description, c.archived_at,
                  (SELECT count(*)::int FROM inv.item_profile p WHERE p.company_id = c.company_id AND p.category_id = c.id) AS item_count
           FROM inv.category c WHERE c.company_id = $1 ORDER BY c.name ASC`,
          [auth.session.companyId],
        ),
        client.query(
          `SELECT b.id, b.name, b.version,b.description, b.archived_at,
                  (SELECT count(*)::int FROM inv.item_profile p WHERE p.company_id = b.company_id AND p.brand_id = b.id) AS item_count
           FROM inv.brand b WHERE b.company_id = $1 ORDER BY b.name ASC`,
          [auth.session.companyId],
        ),
        client.query(
          `SELECT a.id, a.category_id, c.name AS category_name, a.key_name, a.label, a.data_type,
                  a.version,a.unit_hint, a.allowed_values, a.required, a.sort_order
           FROM inv.attribute_def a
           JOIN inv.category c ON (c.company_id, c.id) = (a.company_id, a.category_id)
           WHERE a.company_id = $1 ORDER BY c.name ASC, a.sort_order ASC, a.label ASC`,
          [auth.session.companyId],
        ),
      ]);
      return { categories: categories.rows, brands: brands.rows, attributes: attributes.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}
export { nodes as POST } from "@/server/catalog/config"
