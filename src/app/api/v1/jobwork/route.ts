import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runInTenantTx } from "@/server/auth";
import { requireModulePermission } from "@/server/rbac";
import { AppError, handleApiError, parseJsonBody, todayInTimezone } from "@/server/api";
import {
  advanceStreamRevision,
  applyMovementLeg,
  D,
  ensureStockKey,
  ensureVendorLocation,
  ensureWarehouseSellableLocation,
  hashPayload,
  lockStreamAndCheckReplay,
  newUuid,
  nextDocNumber,
  q6,
} from "@/server/ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireModulePermission(req, "job_work", "view");
  if (!auth.ok) return auth.response;
  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const orders = await client.query(
        `SELECT jt.doc_id, jt.processor_party_id, p.name AS processor_name, jt.operation_name,
                jt.expected_return_on::text, jt.conversion_ratio::text, jt.processing_rate::text,
                jt.closed_at, d.number, d.business_date::text, d.state,
                dl.id AS outward_line_id, dl.item_id, i.name AS item_name, dl.base_qty::text AS sent_qty,
                coalesce((SELECT sum(pr.processed_eq + pr.unused + pr.scrap + pr.loss) FROM inv.processing_return pr WHERE pr.company_id = jt.company_id AND pr.outward_line = dl.id), 0)::text AS accounted_qty,
                coalesce((SELECT sum(pr.processed_eq) FROM inv.processing_return pr WHERE pr.company_id = jt.company_id AND pr.outward_line = dl.id), 0)::text AS processed_eq,
                coalesce((SELECT sum(pr.scrap) FROM inv.processing_return pr WHERE pr.company_id = jt.company_id AND pr.outward_line = dl.id), 0)::text AS scrap_qty,
                coalesce((SELECT sum(pr.loss) FROM inv.processing_return pr WHERE pr.company_id = jt.company_id AND pr.outward_line = dl.id), 0)::text AS loss_qty
         FROM inv.job_terms jt
         JOIN inv.document d ON (d.company_id, d.id) = (jt.company_id, jt.doc_id)
         JOIN inv.doc_line dl ON (dl.company_id, dl.doc_id) = (d.company_id, d.id)
         JOIN inv.item i ON (i.company_id, i.id) = (dl.company_id, dl.item_id)
         JOIN inv.party p ON (p.company_id, p.id) = (jt.company_id, jt.processor_party_id)
         WHERE jt.company_id = $1 ORDER BY d.business_date DESC LIMIT 100`,
        [auth.session.companyId],
      );
      return {
        orders: orders.rows.map((r: { sent_qty: string; accounted_qty: string } & Record<string, unknown>) => ({
          ...r,
          pending_qty: q6(D(r.sent_qty).minus(D(r.accounted_qty))),
        })),
      };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("send"),
    processorPartyId: z.string().uuid(),
    warehouseId: z.string().uuid(),
    itemId: z.string().uuid(),
    qty: z.string(),
    operationName: z.string().trim().min(2).max(100),
    processingRate: z.string().default("0"),
  }),
  z.strictObject({
    action: z.literal("receive"),
    outwardDocId: z.string().uuid(),
    warehouseId: z.string().uuid(),
    processedEq: z.string().default("0"),
    unused: z.string().default("0"),
    scrap: z.string().default("0"),
    loss: z.string().default("0"),
  }),
  z.strictObject({
    action: z.literal("close"),
    outwardDocId: z.string().uuid(),
  }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireModulePermission(req, "job_work", "create", { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  const d = parsed.data;
  try {
    const out = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const cmdId = newUuid();
      const hash = hashPayload(`jw.${d.action}`, d);
      const lock = await lockStreamAndCheckReplay(client, auth.session.companyId, auth.session.principalId, cmdId, `jw.${d.action}`, hash);
      const day = todayInTimezone(lock.company.timezone);

      if (d.action === "send") {
        const qty = D(d.qty);
        if (qty.lte(0)) throw new AppError("INVALID_QTY", "Outward quantity must be positive.", 400);
        const whLoc = await ensureWarehouseSellableLocation(client, auth.session.companyId, d.warehouseId);
        const vendLoc = await ensureVendorLocation(client, auth.session.companyId, d.processorPartyId);
        const item = (await client.query<{ base_unit_id: string }>("SELECT base_unit_id FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.itemId])).rows[0];
        if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
        const key = await ensureStockKey(client, auth.session.companyId, d.itemId, "none", "");
        const docId = newUuid();
        const lineId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "jw_out", day);
        const rev = await advanceStreamRevision(client, auth.session.companyId, cmdId, lock.deviceId, auth.session.principalId, "jw_send", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, source_cmd, posted_at) VALUES ($1,$2,'jw_out','partial',$3,$4,$5,$6,clock_timestamp())`, [auth.session.companyId, docId, num, day, d.processorPartyId, cmdId]);
        await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor) VALUES ($1,$2,$3,1,$4,$5,$6,$6,1)`, [auth.session.companyId, lineId, docId, d.itemId, item.base_unit_id, q6(qty)]);
        await client.query(`INSERT INTO inv.job_terms (company_id, doc_id, processor_party_id, operation_name, processing_rate) VALUES ($1,$2,$3,$4,$5)`, [auth.session.companyId, docId, d.processorPartyId, d.operationName, d.processingRate]);
        const outMv = await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId, itemId: d.itemId, keyId: key.id, locationId: whLoc, deltaQty: q6(qty.neg()), affectsOwnedCost: false });
        await applyMovementLeg(client, auth.session.companyId, rev, 2, { lineId, itemId: d.itemId, keyId: key.id, locationId: vendLoc, deltaQty: q6(qty), explicitValueDelta: q6(D(outMv.valueDelta).neg()), affectsOwnedCost: false });
        return { documentId: docId, number: num };
      }

      if (d.action === "receive") {
        const od = (await client.query<{ line_id: string; item_id: string; unit_id: string; party_id: string; sent_qty: string; state: string }>(
          `SELECT dl.id AS line_id, dl.item_id, dl.unit_id, d.party_id, dl.base_qty::text AS sent_qty, d.state
           FROM inv.document d JOIN inv.doc_line dl ON (dl.company_id, dl.doc_id) = (d.company_id, d.id)
           WHERE d.company_id = $1 AND d.id = $2 FOR UPDATE OF d`,
          [auth.session.companyId, d.outwardDocId],
        )).rows[0];
        if (!od) throw new AppError("JW_NOT_FOUND", "Job work challan not found.", 404);
        if (od.state === "closed") throw new AppError("JW_CLOSED", "Job work challan is already closed.", 409);
        const procEq = D(d.processedEq);
        const unused = D(d.unused);
        const scrap = D(d.scrap);
        const loss = D(d.loss);
        if (procEq.lt(0) || unused.lt(0) || scrap.lt(0) || loss.lt(0)) {
          throw new AppError("INVALID_QTY", "Inward, unused, scrap, and loss quantities cannot be negative.", 400);
        }
        const totalIn = procEq.plus(unused).plus(scrap).plus(loss);
        if (totalIn.lte(0)) throw new AppError("INVALID_QTY", "Enter at least one non-zero inward quantity.", 400);
        const prevAcct = D((await client.query<{ s: string }>(
          "SELECT coalesce(sum(processed_eq + unused + scrap + loss), 0)::text AS s FROM inv.processing_return WHERE company_id = $1 AND outward_line = $2",
          [auth.session.companyId, od.line_id],
        )).rows[0]?.s ?? "0");
        const remaining = D(od.sent_qty).minus(prevAcct);
        if (totalIn.gt(remaining)) {
          throw new AppError("OVER_RECEIPT", `Total accounted quantity (${q6(totalIn)}) exceeds remaining pending material (${q6(remaining)}).`, 409);
        }

        const docId = newUuid();
        const lineId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "jw_in", day);
        const vendLoc = await ensureVendorLocation(client, auth.session.companyId, od.party_id);
        const whLoc = await ensureWarehouseSellableLocation(client, auth.session.companyId, d.warehouseId);
        const key = await ensureStockKey(client, auth.session.companyId, od.item_id, "none", "");
        const rev = await advanceStreamRevision(client, auth.session.companyId, cmdId, lock.deviceId, auth.session.principalId, "jw_receive", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, source_cmd, posted_at) VALUES ($1,$2,'jw_in','posted',$3,$4,$5,$6,clock_timestamp())`, [auth.session.companyId, docId, num, day, od.party_id, cmdId]);
        await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor) VALUES ($1,$2,$3,1,$4,$5,$6,$6,1)`, [auth.session.companyId, lineId, docId, od.item_id, od.unit_id, q6(totalIn)]);
        await client.query(`INSERT INTO inv.processing_return (company_id, outward_line, inward_doc, processed_eq, unused, scrap, loss) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [auth.session.companyId, od.line_id, docId, q6(d.processedEq), q6(d.unused), q6(d.scrap), q6(d.loss)]);
        const returnToWh = procEq.plus(unused);
        const scrapLoss = scrap.plus(loss);
        let nextLeg = 1;
        if (returnToWh.gt(0)) {
          const retOutMv = await applyMovementLeg(client, auth.session.companyId, rev, nextLeg++, {
            lineId,
            itemId: od.item_id,
            keyId: key.id,
            locationId: vendLoc,
            deltaQty: q6(returnToWh.neg()),
            affectsOwnedCost: false,
          });
          await applyMovementLeg(client, auth.session.companyId, rev, nextLeg++, {
            lineId,
            itemId: od.item_id,
            keyId: key.id,
            locationId: whLoc,
            deltaQty: q6(returnToWh),
            explicitValueDelta: q6(D(retOutMv.valueDelta).neg()),
            affectsOwnedCost: false,
          });
        }
        if (scrapLoss.gt(0)) {
          // Write off unreturned scrap/loss from vendor custody so owned item_cost stays reconciled with movement sums.
          await applyMovementLeg(client, auth.session.companyId, rev, nextLeg++, {
            lineId,
            itemId: od.item_id,
            keyId: key.id,
            locationId: vendLoc,
            deltaQty: q6(scrapLoss.neg()),
            affectsOwnedCost: true,
          });
        }
        return { documentId: docId, number: num };
      }

      // Close challan (J03) — strictly requires zero pending input!
      const chk = (await client.query<{ sent: string; acct: string }>(
        `SELECT dl.base_qty::text AS sent,
                coalesce((SELECT sum(pr.processed_eq + pr.unused + pr.scrap + pr.loss) FROM inv.processing_return pr WHERE pr.company_id = dl.company_id AND pr.outward_line = dl.id), 0)::text AS acct
         FROM inv.doc_line dl WHERE dl.company_id = $1 AND dl.doc_id = $2 LIMIT 1`,
        [auth.session.companyId, d.outwardDocId],
      )).rows[0];
      if (!chk) throw new AppError("JW_NOT_FOUND", "Challan not found.", 404);
      const pending = D(chk.sent).minus(D(chk.acct));
      if (pending.abs().gt("0.001")) {
        throw new AppError("PENDING_MATERIAL", `Cannot close challan: ${q6(pending)} remains pending at processor.`, 409);
      }
      await client.query("UPDATE inv.job_terms SET closed_at = now() WHERE company_id = $1 AND doc_id = $2", [auth.session.companyId, d.outwardDocId]);
      await client.query("UPDATE inv.document SET state = 'closed' WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.outwardDocId]);
      return { closed: true };
    });
    return NextResponse.json({ ok: true, ...out }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
