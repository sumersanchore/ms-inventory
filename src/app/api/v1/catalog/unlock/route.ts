import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { parseJsonBody, handleApiError, AppError } from "@/server/api";

export async function POST(req: NextRequest) {
  const auth = await requireOwnerCompany(req, { requireWrite: true });
  if (!auth.ok) return auth.response;
  const body = await parseJsonBody(req, z.strictObject({ deviceId: z.uuid() }));
  if (!body.ok) return body.response;
  const { companyId, principalId: actorId } = auth.session;
  const secret = process.env.SESSION_SECRET;
  try {
    if (!secret || secret.length < 32)
      throw new AppError("UNAVAILABLE", "Offline key service unavailable", 503);
    const deviceId = body.data.deviceId;
    const result = await runInTenantTx(auth.pool, companyId, async (db) =>
      db.query(
        `select d.epoch::text,l.expires_at,s.generation,s.head::text from inv.device d join inv.company c on c.id=d.company_id and c.access_epoch=d.epoch join inv.stream s on s.company_id=c.id join inv.offline_lease l on (l.company_id,l.device_id,l.epoch)=(d.company_id,d.id,d.epoch) where d.company_id=$1 and d.actor_id=$2 and d.id=$3 and d.consent_at is not null and d.revoked_at is null and l.revoked_at is null and l.expires_at>now()`,
        [companyId, actorId, deviceId],
      ),
    );
    const row = result.rows[0];
    if (!row) throw new AppError("LOCKED", "Device locked. Pending work is preserved.", 403);
    const scope = { companyId, actorId, deviceId, epoch: row.epoch };
    const key = createHmac("sha256", secret)
      .update(JSON.stringify(["catalog-key-v1", req.nextUrl.origin, scope]))
      .digest("base64");
    return NextResponse.json(
      { ok: true, scope, key, generation: row.generation, head: row.head, expires: row.expires_at },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return handleApiError(e);
  }
}
