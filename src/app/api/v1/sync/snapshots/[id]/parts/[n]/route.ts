import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string; n: string }> },
) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;

  const { id: rawId, n: rawN } = await context.params;
  const idParsed = z.uuid().safeParse(rawId);
  const partIndex = Number(rawN);
  if (!idParsed.success || !Number.isInteger(partIndex) || partIndex < 1) {
    return NextResponse.json({ ok: false, code: "INVALID_PART_REQUEST" }, { status: 400 });
  }

  try {
    const partData = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const res = await client.query<{
        generation: string;
        base_rev: string;
        part_count: number;
        payload: { index: number; digest: string; records: unknown[] }[];
      }>(
        `SELECT generation::text, base_rev::text, part_count, payload
         FROM inv.snapshot_manifest
         WHERE company_id = $1 AND id = $2 AND actor_id = $3 AND expires_at > now()`,
        [auth.session.companyId, idParsed.data, auth.session.principalId],
      );
      const row = res.rows[0];
      if (!row) return null;
      const part = row.payload.find((p) => p.index === partIndex);
      if (!part) return null;
      return {
        generation: row.generation,
        baseRev: row.base_rev,
        partCount: row.part_count,
        part,
      };
    });

    if (!partData) {
      return NextResponse.json({ ok: false, code: "SNAPSHOT_PART_NOT_FOUND" }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      snapshotId: idParsed.data,
      generation: partData.generation,
      baseRev: partData.baseRev,
      partIndex: partData.part.index,
      partCount: partData.partCount,
      digest: partData.part.digest,
      records: partData.part.records,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
