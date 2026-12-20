import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError, parseJsonBody } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSnapshotSchema = z.strictObject({
  deviceId: z.uuid(),
  partSize: z.number().int().min(10).max(200).default(50),
});

function sha256Hex(value: unknown): string {
  return createHash("sha256")
    .update(
      JSON.stringify(value, (_k, v) =>
        v && typeof v === "object" && !Array.isArray(v)
          ? Object.fromEntries(
              Object.keys(v)
                .sort()
                .map((k) => [k, v[k]]),
            )
          : v,
      ),
      "utf8",
    )
    .digest("hex");
}

export async function POST(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, createSnapshotSchema);
  if (!parsed.ok) return parsed.response;

  const { companyId, principalId } = auth.session;
  const client = await auth.pool.connect();

  try {
    // 1. Capture repeatable-read consistent baseline at stream.head
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    await client.query("SELECT set_config('app.company_id', $1, true)", [companyId]);

    const companyRes = await client.query<{ access_epoch: string }>(
      "SELECT access_epoch::text FROM inv.company WHERE id = $1 AND owner_id = $2",
      [companyId, principalId],
    );
    const epoch = companyRes.rows[0]?.access_epoch;
    if (!epoch) {
      await client.query("ROLLBACK");
      return NextResponse.json({ ok: false, code: "FORBIDDEN" }, { status: 403 });
    }

    const devRes = await client.query<{ id: string }>(
      `SELECT id FROM inv.device
       WHERE company_id = $1 AND id = $2 AND actor_id = $3 AND epoch = $4 AND revoked_at IS NULL`,
      [companyId, parsed.data.deviceId, principalId, epoch],
    );
    if (!devRes.rows[0]) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { ok: false, code: "DEVICE_DENIED", message: "Enrolled active device required." },
        { status: 403 },
      );
    }

    const streamRes = await client.query<{ generation: string; head: string }>(
      "SELECT generation::text, head::text FROM inv.stream WHERE company_id = $1",
      [companyId],
    );
    const stream = streamRes.rows[0];
    if (!stream) {
      await client.query("ROLLBACK");
      return NextResponse.json({ ok: false, code: "STREAM_MISSING" }, { status: 500 });
    }

    const settings = await client.query(
      "SELECT company_id, trade_name, industry, state_code, tax_status, fiscal_start, enabled_modules, version::text FROM inv.company_settings WHERE company_id = $1",
      [companyId],
    );
    const warehouses = await client.query(
      "SELECT id, code, name, is_default FROM inv.warehouse WHERE company_id = $1 AND archived_at IS NULL ORDER BY code",
      [companyId],
    );
    const locations = await client.query(
      "SELECT id, code, name, bucket, warehouse_id FROM inv.location WHERE company_id = $1 AND archived_at IS NULL ORDER BY code",
      [companyId],
    );
    const units = await client.query(
      "SELECT id, symbol, places FROM inv.unit WHERE company_id = $1 ORDER BY symbol",
      [companyId],
    );
    const items = await client.query(
      "SELECT id, sku, name, kind, base_unit_id, tracking, version::text FROM inv.item WHERE company_id = $1 AND archived_at IS NULL ORDER BY sku",
      [companyId],
    );
    const conversions=await client.query("select x.item_id,x.unit_id,x.factor::text,x.measured from inv.item_unit x join inv.item i on (i.company_id,i.id)=(x.company_id,x.item_id) where x.company_id=$1 and i.archived_at is null order by x.item_id,x.unit_id",[companyId])
    const barcodes=await client.query("select b.code,b.item_id,b.unit_id from inv.barcode b join inv.item i on (i.company_id,i.id)=(b.company_id,b.item_id) where b.company_id=$1 and i.archived_at is null order by b.code",[companyId])
    const parties = await client.query(
      "SELECT id, name, customer, supplier, version::text FROM inv.party WHERE company_id = $1 AND archived_at IS NULL ORDER BY name",
      [companyId],
    );
    const balances = await client.query(
      "SELECT key_id, location_id, qty::text, reserved::text, version::text FROM inv.balance WHERE company_id = $1 AND qty <> 0 ORDER BY key_id,location_id",
      [companyId],
    );

    await client.query("COMMIT");

    const allRecords: { entity: string; data: Record<string, unknown> }[] = [
      ...settings.rows.map((r) => ({ entity: "company_settings", data: r })),
      ...warehouses.rows.map((r) => ({ entity: "warehouse", data: r })),
      ...locations.rows.map((r) => ({ entity: "location", data: r })),
      ...units.rows.map((r) => ({ entity: "unit", data: r })),
      ...items.rows.map((r) => ({ entity: "item", data: r })),
      ...conversions.rows.map(data=>({entity:"item_unit",data})),
      ...barcodes.rows.map(data=>({entity:"barcode",data})),
      ...parties.rows.map((r) => ({ entity: "party", data: r })),
      ...balances.rows.map((r) => ({ entity: "balance", data: r })),
    ];

    const parts: { index: number; digest: string; records: typeof allRecords }[] = [];
    for (let i = 0; i < allRecords.length; i += parsed.data.partSize) {
      const slice = allRecords.slice(i, i + parsed.data.partSize);
      parts.push({ index: parts.length + 1, digest: sha256Hex(slice), records: slice });
    }
    if (parts.length === 0) {
      parts.push({ index: 1, digest: sha256Hex([]), records: [] });
    }

    const manifest = {
      parts: parts.map((p) => ({ index: p.index, digest: p.digest, count: p.records.length })),
    };

    // 2. Persist immutable snapshot manifest for resumable part downloads
    const inserted = await runInTenantTx(auth.pool, companyId, async (tx) => {
      const res = await tx.query<{ id: string; expires_at: Date }>(
        `INSERT INTO inv.snapshot_manifest
           (company_id, device_id, actor_id, generation, base_rev, part_count, manifest, payload, expires_at)
         VALUES ($1, $2, $3, $4, $5::bigint, $6, $7::jsonb, $8::jsonb, now() + interval '24 hours')
         RETURNING id, expires_at`,
        [
          companyId,
          parsed.data.deviceId,
          principalId,
          stream.generation,
          stream.head,
          parts.length,
          JSON.stringify(manifest),
          JSON.stringify(parts),
        ],
      );
      return res.rows[0]!;
    });

    return NextResponse.json(
      {
        ok: true,
        snapshotId: inserted.id,
        generation: stream.generation,
        baseRev: stream.head,
        partCount: parts.length,
        manifest,
        expiresAt: inserted.expires_at,
      },
      { status: 201 },
    );
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    return handleApiError(err);
  } finally {
    client.release();
  }
}
