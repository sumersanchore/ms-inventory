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
      const res = await client.query(
        `SELECT e.version,e.id, e.code, e.name, e.department, e.designation, e.phone, e.email, e.inactive_at,
                (SELECT count(*)::int FROM inv.checkout c WHERE c.company_id = e.company_id AND c.employee_id = e.id AND c.return_doc IS NULL) AS active_tools
         FROM inv.employee e WHERE e.company_id = $1 ORDER BY e.name ASC`,
        [auth.session.companyId],
      );
      return { employees: res.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}
export { employees as POST } from "@/server/catalog/masters";
