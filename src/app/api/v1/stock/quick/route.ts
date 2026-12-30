import { NextRequest, NextResponse } from "next/server";
import { runInTenantTx } from "@/server/auth";
import { requireModulePermission } from "@/server/rbac";
import { handleApiError, parseJsonBody } from "@/server/api";
import { executeCommandInTx } from "@/server/commands";
import { quickStockRequestSchema } from "@/validations/quick";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const auth = await requireModulePermission(request, "stock", "create", { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(request, quickStockRequestSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const result = await runInTenantTx(auth.pool, auth.session.companyId, (client) =>
      executeCommandInTx(client, auth.session.companyId, auth.session.principalId, undefined, {
        ...parsed.data,
        type: "quick.v1",
      }),
    );
    return NextResponse.json(result, { status: result.status === "applied" ? 200 : 409 });
  } catch (error) {
    return handleApiError(error);
  }
}
