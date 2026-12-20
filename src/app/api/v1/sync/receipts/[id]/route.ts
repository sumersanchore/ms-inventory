import { NextRequest, NextResponse } from "next/server";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ ok: false, code: "INVALID_ID" }, { status: 400 });
  }

  try {
    const receipt = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const res = await client.query(
        `SELECT id, kind, outcome, result, received_at
         FROM inv.command_receipt WHERE company_id = $1 AND id = $2 AND actor_id = $3`,
        [auth.session.companyId, id, auth.session.principalId],
      );
      return res.rows[0] ?? null;
    });
    if (!receipt) {
      return NextResponse.json({ ok: false, code: "NOT_FOUND" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, receipt });
  } catch (err) {
    return handleApiError(err);
  }
}
