import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError, parseJsonBody } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;
  try {
    const devices = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const res = await client.query(
        `SELECT id, label, epoch::text, enrolled_at, lease_expires_at, last_seen_at, revoked_at
         FROM inv.device WHERE company_id = $1 ORDER BY enrolled_at DESC`,
        [auth.session.companyId],
      );
      return res.rows;
    });
    return NextResponse.json({ ok: true, devices });
  } catch (err) {
    return handleApiError(err);
  }
}

const enrollSchema = z.strictObject({
  label: z.string().trim().min(2).max(80),
  consent: z.literal(true),
  capabilities: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, enrollSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const device = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const co = await client.query<{ access_epoch: string }>(
        "SELECT access_epoch::text FROM inv.company WHERE id = $1 FOR SHARE",
        [auth.session.companyId],
      );
      const ins = await client.query(
        `INSERT INTO inv.device (company_id, actor_id, epoch, label, consent_at, lease_expires_at, last_seen_at, capabilities)
         VALUES ($1, $2, $3, $4, now(), now() + interval '30 days', now(), $5::jsonb)
         RETURNING id, label, epoch::text, enrolled_at, lease_expires_at`,
        [
          auth.session.companyId,
          auth.session.principalId,
          co.rows[0]?.access_epoch ?? "1",
          parsed.data.label,
          JSON.stringify(parsed.data.capabilities ?? {}),
        ],
      );
      const device = ins.rows[0];
      await client.query(
        "INSERT INTO inv.offline_lease (company_id, device_id, epoch, expires_at) VALUES ($1, $2, $3, $4)",
        [auth.session.companyId, device.id, device.epoch, device.lease_expires_at],
      );
      return device;
    });
    return NextResponse.json({ ok: true, device }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
