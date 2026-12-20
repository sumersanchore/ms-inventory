import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { bigintStringSchema, uuidSchema } from "@/validations/common";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;

  const query = z.strictObject({
    after: bigintStringSchema.max(19).refine((value) => BigInt(value) <= 9223372036854775807n).default("0"),
    limit: z.coerce.number().int().min(1).max(200).default(50),
    generation: uuidSchema,
  }).safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!query.success) return NextResponse.json({ ok: false, code: "INVALID_CURSOR" }, { status: 400 });
  const { after: afterRaw, limit, generation } = query.data;

  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const sRes = await client.query<{ head: string; floor_rev: string; generation: string }>(
        "SELECT head::text, floor_rev::text, generation::text FROM inv.stream WHERE company_id = $1",
        [auth.session.companyId],
      );
      const stream = sRes.rows[0];
      if (!stream || stream.generation !== generation || BigInt(afterRaw) < BigInt(stream.floor_rev)) {
        return { mismatch: true, stream };
      }
      const rows = await client.query<{ rev: string; command_id: string; occurred_at: Date; changes: unknown }>(
        `SELECT cs.rev::text, cs.command_id, cs.occurred_at, coalesce(sp.changes, '[]'::jsonb) AS changes
         FROM inv.change_set cs
         LEFT JOIN inv.sync_payload sp ON (sp.company_id, sp.rev) = (cs.company_id, cs.rev)
         WHERE cs.company_id = $1 AND cs.rev > $2::bigint
         ORDER BY cs.rev ASC LIMIT $3`,
        [auth.session.companyId, afterRaw, limit],
      );
      const lastRev = rows.rows[rows.rows.length - 1]?.rev ?? afterRaw;
      return {
        mismatch: false,
        generation: stream?.generation ?? null,
        headRev: stream?.head ?? "0",
        nextCursor: lastRev,
        changes: rows.rows,
      };
    });
    if (data.mismatch) {
      return NextResponse.json({ ok: false, code: "GENERATION_MISMATCH", message: "Refresh snapshot before pulling." }, { status: 410 });
    }
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}
