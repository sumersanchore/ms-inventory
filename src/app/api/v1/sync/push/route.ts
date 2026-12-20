import { NextRequest, NextResponse } from "next/server";
import { syncPushRequestSchema } from "@/validations/sync";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError, parseJsonBody } from "@/server/api";
import { executeCommandInTx, type CommandOutcomeResult } from "@/server/commands";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const auth = await requireOwnerCompany(req, { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, syncPushRequestSchema);
  if (!parsed.ok) return parsed.response;

  const results: CommandOutcomeResult[] = [];
  for (const cmd of parsed.data.commands) {
    try {
      const r = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
        return executeCommandInTx(
          client,
          auth.session.companyId,
          auth.session.principalId,
          parsed.data.deviceId,
          cmd,
          parsed.data.generation,
        );
      });
      results.push(r);
    } catch (err) {
      const res = handleApiError(err);
      if (res.status >= 500) return res;
      const body = (await res.json()) as { code?: string; message?: string };
      results.push({
        id: cmd.id,
        status: "rejected",
        code: body.code ?? "REJECTED",
        message: body.message ?? "Command rejected",
      });
    }
  }

  return NextResponse.json({ ok: true, results });
}
