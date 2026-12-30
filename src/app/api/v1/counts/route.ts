import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runInTenantTx } from "@/server/auth";
import { requireModulePermission } from "@/server/rbac";
import { AppError, handleApiError, parseJsonBody, todayInTimezone } from "@/server/api";
import { advanceStreamRevision, applyMovementLeg, D, hashPayload, lockStreamAndCheckReplay, newUuid, nextDocNumber, q6 } from "@/server/ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireModulePermission(req, "stock", "view");
  if (!auth.ok) return auth.response;
  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const sessions = await client.query(
        `SELECT cs.id, cs.number, cs.state, cs.blind, cs.cutoff_rev::text, cs.started_at, cs.closed_at,
                w.name AS warehouse_name
         FROM inv.count_session cs
         JOIN inv.warehouse w ON (w.company_id, w.id) = (cs.company_id, cs.warehouse_id)
         WHERE cs.company_id = $1 ORDER BY cs.started_at DESC LIMIT 30`,
        [auth.session.companyId],
      );
      const lines = await client.query(
        `SELECT cl.id, cl.count_id, cl.key_id, cl.location_id,
                CASE WHEN cs.blind AND cs.state <> 'closed' THEN NULL ELSE cl.expected_qty::text END AS expected_qty,
                cl.observed_qty::text,
                CASE WHEN cs.blind AND cs.state <> 'closed' THEN NULL ELSE cl.variance_qty::text END AS variance_qty,
                i.sku, i.name AS item_name, l.code AS location_code
         FROM inv.count_line cl
         JOIN inv.count_session cs ON (cs.company_id, cs.id) = (cl.company_id, cl.count_id)
         JOIN inv.stock_key sk ON (sk.company_id, sk.id) = (cl.company_id, cl.key_id)
         JOIN inv.item i ON (i.company_id, i.id) = (sk.company_id, sk.item_id)
         JOIN inv.location l ON (l.company_id, l.id) = (cl.company_id, cl.location_id)
         WHERE cl.company_id = $1 ORDER BY i.name ASC LIMIT 300`,
        [auth.session.companyId],
      );
      return { sessions: sessions.rows, lines: lines.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("start"), warehouseId: z.string().uuid(), blind: z.boolean().default(true), notes: z.string().max(300).optional() }),
  z.strictObject({ action: z.literal("observe"), countLineId: z.string().uuid(), observedQty: z.string() }),
  z.strictObject({ action: z.literal("close"), countId: z.string().uuid(), postAdjustments: z.boolean().default(true) }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireModulePermission(req, "stock", "create", { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  try {
    const out = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      if (parsed.data.action === "start") {
        const sRes = await client.query<{ head: string }>("SELECT head::text FROM inv.stream WHERE company_id = $1", [auth.session.companyId]);
        const num = await nextDocNumber(client, auth.session.companyId, "count", todayInTimezone());
        const cIns = await client.query<{ id: string }>(
          `INSERT INTO inv.count_session (company_id, number, warehouse_id, blind, cutoff_rev, notes)
           VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
          [auth.session.companyId, num, parsed.data.warehouseId, parsed.data.blind, sRes.rows[0]?.head ?? "0", parsed.data.notes ?? null],
        );
        const countId = cIns.rows[0]!.id;
        const locs = await client.query<{ id: string }>(
          "SELECT id FROM inv.location WHERE company_id = $1 AND warehouse_id = $2 AND bucket = 'sellable' AND archived_at IS NULL",
          [auth.session.companyId, parsed.data.warehouseId],
        );
        for (const loc of locs.rows) {
          await client.query("INSERT INTO inv.count_scope (company_id, count_id, location_id) VALUES ($1,$2,$3)", [auth.session.companyId, countId, loc.id]);
          await client.query("UPDATE inv.location SET frozen_by_count_id = $2 WHERE company_id = $1 AND id = $3", [auth.session.companyId, countId, loc.id]);
          const bals = await client.query<{ key_id: string; qty: string }>(
            "SELECT key_id, qty::text FROM inv.balance WHERE company_id = $1 AND location_id = $2",
            [auth.session.companyId, loc.id],
          );
          for (const b of bals.rows) {
            await client.query(
              `INSERT INTO inv.count_line (company_id, count_id, key_id, location_id, expected_qty)
               VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,
              [auth.session.companyId, countId, b.key_id, loc.id, b.qty],
            );
          }
        }
        return { countId, number: num };
      }

      if (parsed.data.action === "observe") {
        const obs = D(parsed.data.observedQty);
        if (obs.lt(0)) throw new AppError("INVALID_QTY", "Observed quantity cannot be negative.", 400);
        const sess = (await client.query<{ state: string }>(
          `SELECT cs.state FROM inv.count_line cl
           JOIN inv.count_session cs ON (cs.company_id, cs.id) = (cl.company_id, cl.count_id)
           WHERE cl.company_id = $1 AND cl.id = $2 FOR UPDATE OF cs`,
          [auth.session.companyId, parsed.data.countLineId],
        )).rows[0];
        if (!sess) throw new AppError("COUNT_LINE_NOT_FOUND", "Count line not found.", 404);
        if (sess.state === "closed") throw new AppError("COUNT_CLOSED", "Cannot modify a closed count session.", 409);
        const upd = await client.query(
          `UPDATE inv.count_line
           SET observed_qty = $3, variance_qty = $3::numeric - expected_qty, counted_at = now()
           WHERE company_id = $1 AND id = $2
           RETURNING id, observed_qty::text`,
          [auth.session.companyId, parsed.data.countLineId, q6(obs)],
        );
        return { line: upd.rows[0] };
      }

      const countId = parsed.data.countId;
      const countRow = (await client.query<{ state: string }>(
        "SELECT state FROM inv.count_session WHERE company_id = $1 AND id = $2 FOR UPDATE",
        [auth.session.companyId, countId],
      )).rows[0];
      if (!countRow) throw new AppError("COUNT_NOT_FOUND", "Count session not found.", 404);
      if (countRow.state === "closed") throw new AppError("COUNT_CLOSED", "This count session is already closed.", 409);
      const lines = (await client.query<{ id: string; key_id: string; location_id: string; expected_qty: string; observed_qty: string | null; item_id: string; unit_id: string }>(
        `SELECT cl.id, cl.key_id, cl.location_id, cl.expected_qty::text, cl.observed_qty::text,
                sk.item_id, i.base_unit_id AS unit_id
         FROM inv.count_line cl
         JOIN inv.stock_key sk ON (sk.company_id, sk.id) = (cl.company_id, cl.key_id)
         JOIN inv.item i ON (i.company_id, i.id) = (sk.company_id, sk.item_id)
         WHERE cl.company_id = $1 AND cl.count_id = $2`,
        [auth.session.companyId, countId],
      )).rows;

      let adjusted = 0;
      if (parsed.data.postAdjustments) {
        const diffs = lines.filter((l) => l.observed_qty !== null && !D(l.observed_qty).eq(D(l.expected_qty)));
        if (diffs.length > 0) {
          const cmdId = newUuid();
          const hash = hashPayload("count.close", { countId });
          const lock = await lockStreamAndCheckReplay(client, auth.session.companyId, auth.session.principalId, cmdId, "count.close", hash);
          const day = todayInTimezone(lock.company.timezone);
          const docId = newUuid();
          const num = await nextDocNumber(client, auth.session.companyId, "count_adj", day);
          const rev = await advanceStreamRevision(client, auth.session.companyId, cmdId, lock.deviceId, auth.session.principalId, "count.close", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
          await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, source_cmd, posted_at) VALUES ($1,$2,'count_adjustment','posted',$3,$4,$5,clock_timestamp())`, [auth.session.companyId, docId, num, day, cmdId]);
          for (let i = 0; i < diffs.length; i++) {
            const dl = diffs[i]!;
            const delta = D(dl.observed_qty!).minus(D(dl.expected_qty));
            const lineId = newUuid();
            await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor) VALUES ($1,$2,$3,$4,$5,$6,$7,$7,1)`, [auth.session.companyId, lineId, docId, i + 1, dl.item_id, dl.unit_id, q6(delta.abs())]);
            await applyMovementLeg(client, auth.session.companyId, rev, i + 1, { lineId, itemId: dl.item_id, keyId: dl.key_id, locationId: dl.location_id, deltaQty: q6(delta), affectsOwnedCost: true, skipFreezeCheck: true });
            await client.query("UPDATE inv.count_line SET adjustment_doc_id = $2 WHERE company_id = $1 AND id = $3", [auth.session.companyId, docId, dl.id]);
            adjusted++;
          }
        }
      }

      await client.query("UPDATE inv.location SET frozen_by_count_id = NULL WHERE company_id = $1 AND frozen_by_count_id = $2", [auth.session.companyId, countId]);
      await client.query("UPDATE inv.count_session SET state = 'closed', closed_at = now() WHERE company_id = $1 AND id = $2", [auth.session.companyId, countId]);
      return { closed: true, adjusted };
    });
    return NextResponse.json({ ok: true, ...out }, { status: parsed.data.action === "start" ? 201 : 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
