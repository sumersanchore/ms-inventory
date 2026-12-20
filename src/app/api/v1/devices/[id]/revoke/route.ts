import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError, parseJsonBody } from "@/server/api";
import { recordAudit } from "@/server/ledger";

export const runtime = "nodejs";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;
  const id = z.uuid().safeParse((await context.params).id);
  if (!id.success) return NextResponse.json({ ok: false, code: "INVALID_ID" }, { status: 400 });
  const parsed = await parseJsonBody(req, z.strictObject({ reason: z.string().trim().min(2).max(200) }));
  if (!parsed.ok) return parsed.response;

  const { companyId, principalId } = auth.session;
  try {
    const found = await runInTenantTx(auth.pool, companyId, async (client) => {
      await client.query("SELECT id FROM inv.company WHERE id = $1 AND owner_id = $2 FOR SHARE", [companyId, principalId]);
      const device = await client.query<{ revoked_at: Date | null }>(
        "SELECT revoked_at FROM inv.device WHERE company_id = $1 AND id = $2 AND actor_id = $3 FOR UPDATE",
        [companyId, id.data, principalId],
      );
      if (!device.rows[0]) return false;
      if (device.rows[0].revoked_at) return true;
      await client.query("UPDATE inv.device SET revoked_at = now() WHERE company_id = $1 AND id = $2", [companyId, id.data]);
      await client.query("UPDATE inv.offline_lease SET revoked_at = now() WHERE company_id = $1 AND device_id = $2 AND revoked_at IS NULL", [companyId, id.data]);
      await recordAudit(client, companyId, principalId, null, "device.revoke", id.data, parsed.data.reason);
      return true;
    });
    return found ? NextResponse.json({ ok: true }) : NextResponse.json({ ok: false, code: "NOT_FOUND" }, { status: 404 });
  } catch (error) {
    return handleApiError(error);
  }
}
