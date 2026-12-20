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
      const streamRes = await client.query<{ head: string; floor_rev: string; generation: string }>(
        "SELECT head::text, floor_rev::text, generation::text FROM inv.stream WHERE company_id = $1",
        [auth.session.companyId],
      );
      const s = streamRes.rows[0];
      return {
        serverTime: new Date().toISOString(),
        companyId: auth.session.companyId,
        generation: s?.generation ?? null,
        floorRev: s?.floor_rev ?? "0",
        headRev: s?.head ?? "0",
        writeEnabled: auth.session.writeEnabled,
        supportedCommands: [
          "quick.v1",
          "item.create.v1",
          "party.create.v1",
          "receipt.other.v1",
          "stock.issue.v1",
        ],
      };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}
