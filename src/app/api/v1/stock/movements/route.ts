import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runInTenantTx } from "@/server/auth";
import { requireModulePermission } from "@/server/rbac";
import { AppError, handleApiError, parseJsonBody, todayInTimezone } from "@/server/api";
import {
  advanceStreamRevision,
  applyMovementLeg,
  D,
  ensureEmployeeLocation,
  ensureStockKey,
  ensureSystemLocation,
  hashPayload,
  lockStreamAndCheckReplay,
  newUuid,
  nextDocNumber,
  q6,
  recordAudit,
} from "@/server/ledger";

export const runtime = "nodejs";

const schema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("other_in"),
    commandId: z.string().uuid().optional(),
    itemId: z.string().uuid(),
    locationId: z.string().uuid(),
    qty: z.string(),
    unitCost: z.string(),
    reason: z.string().trim().min(2).max(300),
    trackingCode: z.string().optional(),
    expiresOn: z.string().optional(),
    businessDate: z.string().optional(),
  }),
  z.strictObject({
    kind: z.literal("issue"),
    commandId: z.string().uuid().optional(),
    mode: z.enum(["consume", "custody"]).default("consume"),
    itemId: z.string().uuid(),
    locationId: z.string().uuid(),
    employeeId: z.string().uuid().optional(),
    qty: z.string(),
    reason: z.string().trim().min(2).max(300),
    trackingCode: z.string().optional(),
    businessDate: z.string().optional(),
  }),
  z.strictObject({
    kind: z.literal("return_custody"),
    commandId: z.string().uuid().optional(),
    itemId: z.string().uuid(),
    employeeId: z.string().uuid(),
    toLocationId: z.string().uuid(),
    qty: z.string(),
    reason: z.string().trim().min(2).max(300),
    trackingCode: z.string().optional(),
    businessDate: z.string().optional(),
  }),
  z.strictObject({
    kind: z.literal("transfer_ship"),
    commandId: z.string().uuid().optional(),
    itemId: z.string().uuid(),
    fromLocationId: z.string().uuid(),
    toLocationId: z.string().uuid(),
    qty: z.string(),
    reason: z.string().trim().max(300).default("Warehouse transfer"),
    trackingCode: z.string().optional(),
    businessDate: z.string().optional(),
  }),
  z.strictObject({
    kind: z.literal("transfer_receive"),
    commandId: z.string().uuid().optional(),
    transferDocId: z.string().uuid(),
    toLocationId: z.string().uuid(),
    qty: z.string(),
    businessDate: z.string().optional(),
  }),
  z.strictObject({
    kind: z.literal("adjust"),
    commandId: z.string().uuid().optional(),
    itemId: z.string().uuid(),
    locationId: z.string().uuid(),
    countedQty: z.string(),
    unitCost: z.string().optional(),
    reason: z.string().trim().min(2).max(300),
    trackingCode: z.string().optional(),
    businessDate: z.string().optional(),
  }),
]);

export async function GET(req: NextRequest) {
  const auth = await requireModulePermission(req, "stock", "view");
  if (!auth.ok) return auth.response;
  try {
    const transfers = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const res = await client.query(
        `SELECT d.id, d.number, d.state, d.business_date::text, d.snapshot,
                dl.id AS line_id, dl.item_id, i.sku, i.name AS item_name, dl.base_qty::text AS shipped_qty,
                coalesce((SELECT sum(ll.applied_qty) FROM inv.line_link ll WHERE ll.company_id = d.company_id AND ll.from_line = dl.id AND ll.relation = 'transfer_receipt'), 0)::text AS received_qty
         FROM inv.document d
         JOIN inv.doc_line dl ON (dl.company_id, dl.doc_id) = (d.company_id, d.id)
         JOIN inv.item i ON (i.company_id, i.id) = (dl.company_id, dl.item_id)
         WHERE d.company_id = $1 AND d.kind = 'transfer_out'
         ORDER BY d.posted_at DESC NULLS LAST LIMIT 100`,
        [auth.session.companyId],
      );
      return res.rows;
    });
    return NextResponse.json({ ok: true, transfers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModulePermission(req, "stock", "create", { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  const d = parsed.data;
  const commandId = d.commandId ?? newUuid();
  try {
    const out = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const hash = hashPayload(`stock.${d.kind}`, d);
      const lock = await lockStreamAndCheckReplay(client, auth.session.companyId, auth.session.principalId, commandId, `stock.${d.kind}`, hash);
      if (lock.replayed) return { replayed: true, ...lock.replayed };
      const day = d.businessDate ?? todayInTimezone(lock.company.timezone);

      if (d.kind === "other_in") {
        const qty = D(d.qty);
        if (qty.lte(0)) throw new AppError("INVALID_QTY", "Quantity must be positive.", 400);
        const item = (await client.query<{ base_unit_id: string; tracking: "none" | "lot" | "serial" }>("SELECT base_unit_id, tracking FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.itemId])).rows[0];
        if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
        const key = await ensureStockKey(client, auth.session.companyId, d.itemId, item.tracking, d.trackingCode, d.expiresOn);
        const docId = newUuid();
        const lineId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "other_in", day);
        const rev = await advanceStreamRevision(client, auth.session.companyId, commandId, lock.deviceId, auth.session.principalId, "other_in", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, source_cmd, snapshot, posted_at) VALUES ($1,$2,'other_in','posted',$3,$4,$5,$6::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, commandId, JSON.stringify({ reason: d.reason })]);
        await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor, rate) VALUES ($1,$2,$3,1,$4,$5,$6,$6,1,$7)`, [auth.session.companyId, lineId, docId, d.itemId, item.base_unit_id, q6(qty), d.unitCost]);
        const mv = await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId, itemId: d.itemId, keyId: key.id, locationId: d.locationId, deltaQty: q6(qty), unitCost: d.unitCost, affectsOwnedCost: true });
        await recordAudit(client, auth.session.companyId, auth.session.principalId, commandId, "other_in", docId, d.reason, { onHand: mv.onHand });
        return { documentId: docId, number: num, rev, onHand: mv.onHand };
      }

      if (d.kind === "issue") {
        const qty = D(d.qty);
        if (qty.lte(0)) throw new AppError("INVALID_QTY", "Quantity must be positive.", 400);
        const item = (await client.query<{ base_unit_id: string; tracking: "none" | "lot" | "serial" }>("SELECT base_unit_id, tracking FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.itemId])).rows[0];
        if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
        const key = await ensureStockKey(client, auth.session.companyId, d.itemId, item.tracking, d.trackingCode);
        if (key.blocked) throw new AppError("STOCK_BLOCKED", "Stock key is on recall/hold.", 409);

        const docId = newUuid();
        const lineId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "issue", day);
        const rev = await advanceStreamRevision(client, auth.session.companyId, commandId, lock.deviceId, auth.session.principalId, "issue", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, source_cmd, snapshot, posted_at) VALUES ($1,$2,$3,'posted',$4,$5,$6,$7::jsonb,clock_timestamp())`, [auth.session.companyId, docId, d.mode === "custody" ? "custody_issue" : "consume", num, day, commandId, JSON.stringify({ reason: d.reason, employeeId: d.employeeId ?? null, mode: d.mode })]);
        await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor) VALUES ($1,$2,$3,1,$4,$5,$6,$6,1)`, [auth.session.companyId, lineId, docId, d.itemId, item.base_unit_id, q6(qty)]);

        if (d.mode === "custody") {
          if (!d.employeeId) throw new AppError("EMPLOYEE_REQUIRED", "Select an employee for custody issue.", 400);
          const empLoc = await ensureEmployeeLocation(client, auth.session.companyId, d.employeeId);
          const outMv = await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId, itemId: d.itemId, keyId: key.id, locationId: d.locationId, deltaQty: q6(qty.neg()), affectsOwnedCost: false });
          await applyMovementLeg(client, auth.session.companyId, rev, 2, { lineId, itemId: d.itemId, keyId: key.id, locationId: empLoc, deltaQty: q6(qty), explicitValueDelta: q6(D(outMv.valueDelta).neg()), affectsOwnedCost: false });
          return { documentId: docId, number: num, rev, onHand: outMv.onHand };
        }
        const mv = await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId, itemId: d.itemId, keyId: key.id, locationId: d.locationId, deltaQty: q6(qty.neg()), affectsOwnedCost: true });
        return { documentId: docId, number: num, rev, onHand: mv.onHand };
      }

      if (d.kind === "return_custody") {
        const qty = D(d.qty);
        if (qty.lte(0)) throw new AppError("INVALID_QTY", "Quantity must be positive.", 400);
        const item = (await client.query<{ base_unit_id: string; tracking: "none" | "lot" | "serial" }>("SELECT base_unit_id, tracking FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.itemId])).rows[0];
        if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
        const key = await ensureStockKey(client, auth.session.companyId, d.itemId, item.tracking, d.trackingCode);
        const empLoc = await ensureEmployeeLocation(client, auth.session.companyId, d.employeeId);
        const docId = newUuid();
        const lineId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "custody_return", day);
        const rev = await advanceStreamRevision(client, auth.session.companyId, commandId, lock.deviceId, auth.session.principalId, "return_custody", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, source_cmd, snapshot, posted_at) VALUES ($1,$2,'custody_return','posted',$3,$4,$5,$6::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, commandId, JSON.stringify({ reason: d.reason, employeeId: d.employeeId })]);
        await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor) VALUES ($1,$2,$3,1,$4,$5,$6,$6,1)`, [auth.session.companyId, lineId, docId, d.itemId, item.base_unit_id, q6(qty)]);
        const outMv = await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId, itemId: d.itemId, keyId: key.id, locationId: empLoc, deltaQty: q6(qty.neg()), affectsOwnedCost: false });
        await applyMovementLeg(client, auth.session.companyId, rev, 2, { lineId, itemId: d.itemId, keyId: key.id, locationId: d.toLocationId, deltaQty: q6(qty), explicitValueDelta: q6(D(outMv.valueDelta).neg()), affectsOwnedCost: false });
        return { documentId: docId, number: num, rev };
      }

      if (d.kind === "transfer_ship") {
        const qty = D(d.qty);
        if (qty.lte(0)) throw new AppError("INVALID_QTY", "Quantity must be positive.", 400);
        if (d.fromLocationId === d.toLocationId) throw new AppError("SAME_LOCATION", "Choose different source and destination locations.", 400);
        const item = (await client.query<{ base_unit_id: string; tracking: "none" | "lot" | "serial" }>("SELECT base_unit_id, tracking FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.itemId])).rows[0];
        if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
        const key = await ensureStockKey(client, auth.session.companyId, d.itemId, item.tracking, d.trackingCode);
        const transitLoc = await ensureSystemLocation(client, auth.session.companyId, "transit");
        const docId = newUuid();
        const lineId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "transfer_out", day);
        const rev = await advanceStreamRevision(client, auth.session.companyId, commandId, lock.deviceId, auth.session.principalId, "transfer_ship", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, source_cmd, snapshot, posted_at) VALUES ($1,$2,'transfer_out','partial',$3,$4,$5,$6::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, commandId, JSON.stringify({ fromLocationId: d.fromLocationId, toLocationId: d.toLocationId, transitLocationId: transitLoc, reason: d.reason, keyId: key.id })]);
        await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor) VALUES ($1,$2,$3,1,$4,$5,$6,$6,1)`, [auth.session.companyId, lineId, docId, d.itemId, item.base_unit_id, q6(qty)]);
        const outMv = await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId, itemId: d.itemId, keyId: key.id, locationId: d.fromLocationId, deltaQty: q6(qty.neg()), affectsOwnedCost: false });
        await applyMovementLeg(client, auth.session.companyId, rev, 2, { lineId, itemId: d.itemId, keyId: key.id, locationId: transitLoc, deltaQty: q6(qty), explicitValueDelta: q6(D(outMv.valueDelta).neg()), affectsOwnedCost: false });
        return { documentId: docId, number: num, rev };
      }

      if (d.kind === "transfer_receive") {
        const qty = D(d.qty);
        if (qty.lte(0)) throw new AppError("INVALID_QTY", "Quantity must be positive.", 400);
        const txDoc = (await client.query<{ id: string; snapshot: Record<string, string>; line_id: string; item_id: string; unit_id: string; shipped_qty: string }>(
          `SELECT d.id, d.snapshot, dl.id AS line_id, dl.item_id, dl.unit_id, dl.base_qty::text AS shipped_qty
           FROM inv.document d JOIN inv.doc_line dl ON (dl.company_id, dl.doc_id) = (d.company_id, d.id)
           WHERE d.company_id = $1 AND d.id = $2 AND d.kind = 'transfer_out' FOR UPDATE OF d`,
          [auth.session.companyId, d.transferDocId],
        )).rows[0];
        if (!txDoc) throw new AppError("TRANSFER_NOT_FOUND", "Transfer dispatch not found.", 404);
        const prevRec = D((await client.query<{ s: string }>("SELECT coalesce(sum(applied_qty), 0)::text AS s FROM inv.line_link WHERE company_id = $1 AND from_line = $2 AND relation = 'transfer_receipt'", [auth.session.companyId, txDoc.line_id])).rows[0]?.s ?? "0");
        const remaining = D(txDoc.shipped_qty).minus(prevRec);
        if (qty.gt(remaining)) throw new AppError("OVER_RECEIPT", `Cannot receive ${q6(qty)}; only ${q6(remaining)} remains in transit.`, 409);
        const transitLoc = txDoc.snapshot.transitLocationId ?? await ensureSystemLocation(client, auth.session.companyId, "transit");
        const keyId = txDoc.snapshot.keyId!;
        const docId = newUuid();
        const lineId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "transfer_in", day);
        const rev = await advanceStreamRevision(client, auth.session.companyId, commandId, lock.deviceId, auth.session.principalId, "transfer_receive", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, source_cmd, snapshot, posted_at) VALUES ($1,$2,'transfer_in','posted',$3,$4,$5,$6::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, commandId, JSON.stringify({ transferDocId: d.transferDocId })]);
        await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor) VALUES ($1,$2,$3,1,$4,$5,$6,$6,1)`, [auth.session.companyId, lineId, docId, txDoc.item_id, txDoc.unit_id, q6(qty)]);
        await client.query(`INSERT INTO inv.line_link (company_id, from_line, to_line, relation, applied_qty) VALUES ($1,$2,$3,'transfer_receipt',$4)`, [auth.session.companyId, txDoc.line_id, lineId, q6(qty)]);
        const outMv = await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId, itemId: txDoc.item_id, keyId, locationId: transitLoc, deltaQty: q6(qty.neg()), affectsOwnedCost: false });
        await applyMovementLeg(client, auth.session.companyId, rev, 2, { lineId, itemId: txDoc.item_id, keyId, locationId: d.toLocationId, deltaQty: q6(qty), explicitValueDelta: q6(D(outMv.valueDelta).neg()), affectsOwnedCost: false });
        if (remaining.minus(qty).eq(0)) {
          await client.query("UPDATE inv.document SET state = 'closed' WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.transferDocId]);
        }
        return { documentId: docId, number: num, rev };
      }

      // Stock Adjustment (I06)
      const counted = D(d.countedQty);
      if (counted.lt(0)) throw new AppError("INVALID_QTY", "Counted quantity cannot be negative.", 400);
      const item = (await client.query<{ base_unit_id: string; tracking: "none" | "lot" | "serial" }>("SELECT base_unit_id, tracking FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.itemId])).rows[0];
      if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
      const key = await ensureStockKey(client, auth.session.companyId, d.itemId, item.tracking, d.trackingCode);
      const curBal = D((await client.query<{ qty: string }>("SELECT qty::text FROM inv.balance WHERE company_id = $1 AND key_id = $2 AND location_id = $3", [auth.session.companyId, key.id, d.locationId])).rows[0]?.qty ?? "0");
      const delta = counted.minus(curBal);
      if (delta.eq(0)) throw new AppError("NO_VARIANCE", "Counted quantity matches current stock. No adjustment required.", 409);

      const docId = newUuid();
      const lineId = newUuid();
      const num = await nextDocNumber(client, auth.session.companyId, "adjust", day);
      const rev = await advanceStreamRevision(client, auth.session.companyId, commandId, lock.deviceId, auth.session.principalId, "adjust", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
      await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, source_cmd, snapshot, posted_at) VALUES ($1,$2,'adjustment','posted',$3,$4,$5,$6::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, commandId, JSON.stringify({ reason: d.reason, before: q6(curBal), after: q6(counted), delta: q6(delta) })]);
      await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor, rate) VALUES ($1,$2,$3,1,$4,$5,$6,$6,1,$7)`, [auth.session.companyId, lineId, docId, d.itemId, item.base_unit_id, q6(delta.abs()), d.unitCost ?? null]);
      const mv = await applyMovementLeg(client, auth.session.companyId, rev, 1, {
        lineId,
        itemId: d.itemId,
        keyId: key.id,
        locationId: d.locationId,
        deltaQty: q6(delta),
        ...(delta.gt(0) && d.unitCost ? { unitCost: d.unitCost } : {}),
        affectsOwnedCost: true,
      });
      await recordAudit(client, auth.session.companyId, auth.session.principalId, commandId, "stock.adjust", docId, d.reason, { before: q6(curBal), after: q6(counted), delta: q6(delta) });
      return { documentId: docId, number: num, rev, delta: q6(delta), onHand: mv.onHand };
    });
    return NextResponse.json({ ok: true, ...out }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
