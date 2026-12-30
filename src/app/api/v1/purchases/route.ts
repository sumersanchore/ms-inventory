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
  ensureWarehouseHoldLocation,
  ensureWarehouseSellableLocation,
  hashPayload,
  lockStreamAndCheckReplay,
  m2,
  newUuid,
  nextDocNumber,
  q6,
  recordAudit,
} from "@/server/ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireModulePermission(req, "purchases", "view");
  if (!auth.ok) return auth.response;
  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const docs = await client.query(
        `SELECT d.id, d.kind, d.state, d.number, d.business_date::text, d.party_id, d.external_ref, d.snapshot,
                p.name AS party_name,
                coalesce((SELECT sum(dl.base_qty) FROM inv.doc_line dl WHERE dl.company_id = d.company_id AND dl.doc_id = d.id), 0)::text AS total_qty,
                coalesce((SELECT sum(coalesce(dl.net, dl.base_qty * coalesce(dl.rate, 0)) + coalesce(dl.tax, 0)) FROM inv.doc_line dl WHERE dl.company_id = d.company_id AND dl.doc_id = d.id), 0)::text AS total_amount,
                (SELECT json_agg(json_build_object('id', dl.id, 'item_id', dl.item_id, 'sku', i.sku, 'name', i.name, 'qty', dl.base_qty::text, 'rate', dl.rate::text, 'net', dl.net::text, 'tax', dl.tax::text))
                 FROM inv.doc_line dl JOIN inv.item i ON (i.company_id, i.id) = (dl.company_id, dl.item_id)
                 WHERE dl.company_id = d.company_id AND dl.doc_id = d.id) AS lines
         FROM inv.document d
         LEFT JOIN inv.party p ON (p.company_id, p.id) = (d.company_id, d.party_id)
         WHERE d.company_id = $1 AND d.kind IN ('purchase_order','grn','purchase_bill','purchase_return','vendor_credit')
         ORDER BY d.business_date DESC, d.posted_at DESC NULLS LAST, d.id DESC LIMIT 200`,
        [auth.session.companyId],
      );
      const inspections = await client.query(
        `SELECT sp.id, sp.doc_id, sp.source_line_id, sp.passed_qty::text, sp.rejected_qty::text, sp.pending_qty::text, sp.disposition, sp.notes, sp.inspected_at,
                d.number AS doc_number, i.name AS item_name
         FROM inv.inspection_split sp
         JOIN inv.document d ON (d.company_id, d.id) = (sp.company_id, sp.doc_id)
         JOIN inv.doc_line dl ON (dl.company_id, dl.id) = (sp.company_id, sp.source_line_id)
         JOIN inv.item i ON (i.company_id, i.id) = (dl.company_id, dl.item_id)
         WHERE sp.company_id = $1 ORDER BY sp.inspected_at DESC LIMIT 100`,
        [auth.session.companyId],
      );
      return { documents: docs.rows, inspections: inspections.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("po_create"),
    partyId: z.string().uuid(),
    businessDate: z.string().optional(),
    notes: z.string().max(300).optional(),
    lines: z.array(z.strictObject({ itemId: z.string().uuid(), qty: z.string(), rate: z.string(), taxRate: z.coerce.number().min(0).max(100).default(18) })).min(1),
  }),
  z.strictObject({
    action: z.literal("grn_receive"),
    commandId: z.string().uuid().optional(),
    partyId: z.string().uuid(),
    warehouseId: z.string().uuid(),
    poDocId: z.string().uuid().optional().nullable(),
    externalRef: z.string().trim().max(80).optional(),
    sendToHold: z.boolean().default(false),
    businessDate: z.string().optional(),
    lines: z.array(z.strictObject({ itemId: z.string().uuid(), qty: z.string(), rate: z.string(), trackingCode: z.string().optional(), expiresOn: z.string().optional() })).min(1),
  }),
  z.strictObject({
    action: z.literal("inspect"),
    grnDocId: z.string().uuid(),
    warehouseId: z.string().uuid(),
    itemId: z.string().uuid(),
    sourceLineId: z.string().uuid(),
    passedQty: z.string(),
    rejectedQty: z.string(),
    notes: z.string().max(300).optional(),
  }),
  z.strictObject({
    action: z.literal("bill_post"),
    partyId: z.string().uuid(),
    grnDocId: z.string().uuid().optional().nullable(),
    externalRef: z.string().trim().min(1).max(80),
    dueOn: z.string().optional(),
    amount: z.string(),
    taxAmount: z.string().default("0"),
    notes: z.string().max(300).optional(),
  }),
  z.strictObject({
    action: z.literal("return_post"),
    partyId: z.string().uuid(),
    warehouseId: z.string().uuid(),
    sourceBucket: z.enum(["sellable", "hold"]).default("hold"),
    itemId: z.string().uuid(),
    qty: z.string(),
    rate: z.string(),
    reason: z.string().trim().min(2).max(300),
    trackingCode: z.string().optional(),
  }),
  z.strictObject({
    action: z.literal("credit_post"),
    partyId: z.string().uuid(),
    returnDocId: z.string().uuid().optional().nullable(),
    amount: z.string(),
    notes: z.string().max(300).optional(),
  }),
  z.strictObject({
    action: z.literal("doc_cancel"),
    docId: z.string().uuid(),
    reason: z.string().trim().max(300).default("Cancelled by owner"),
  }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireModulePermission(req, "purchases", "create", { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  const d = parsed.data;
  try {
    const out = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const cmdId = "commandId" in d && d.commandId ? d.commandId : newUuid();
      const hash = hashPayload(`purchase.${d.action}`, d);
      const lock = await lockStreamAndCheckReplay(client, auth.session.companyId, auth.session.principalId, cmdId, `purchase.${d.action}`, hash);
      if (lock.replayed) return { replayed: true, ...lock.replayed };
      const day = ("businessDate" in d && d.businessDate) || todayInTimezone(lock.company.timezone);

      if (d.action === "po_create") {
        const docId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "purchase_order", day);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, snapshot, posted_at) VALUES ($1,$2,'purchase_order','confirmed',$3,$4,$5,$6::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, d.partyId, JSON.stringify({ notes: d.notes ?? "" })]);
        for (let i = 0; i < d.lines.length; i++) {
          const l = d.lines[i]!;
          const item = (await client.query<{ base_unit_id: string }>("SELECT base_unit_id FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, l.itemId])).rows[0];
          if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
          const net = D(l.qty).mul(D(l.rate));
          const tax = net.mul(D(l.taxRate)).div(100);
          await client.query(`INSERT INTO inv.doc_line (company_id, doc_id, pos, item_id, unit_id, entered, base_qty, factor, rate, net, tax) VALUES ($1,$2,$3,$4,$5,$6,$6,1,$7,$8,$9)`, [auth.session.companyId, docId, i + 1, l.itemId, item.base_unit_id, q6(l.qty), q6(l.rate), m2(net), m2(tax)]);
        }
        return { documentId: docId, number: num };
      }

      if (d.action === "grn_receive") {
        const targetLoc = d.sendToHold
          ? await ensureWarehouseHoldLocation(client, auth.session.companyId, d.warehouseId)
          : await ensureWarehouseSellableLocation(client, auth.session.companyId, d.warehouseId);
        const docId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "grn", day);
        const rev = await advanceStreamRevision(client, auth.session.companyId, cmdId, lock.deviceId, auth.session.principalId, "grn_receive", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, external_ref, source_cmd, snapshot, posted_at) VALUES ($1,$2,'grn','posted',$3,$4,$5,$6,$7,$8::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, d.partyId, d.externalRef || null, cmdId, JSON.stringify({ poDocId: d.poDocId ?? null, warehouseId: d.warehouseId, hold: d.sendToHold })]);
        for (let i = 0; i < d.lines.length; i++) {
          const l = d.lines[i]!;
          if (D(l.qty).lte(0) || D(l.rate).lt(0)) throw new AppError("INVALID_LINE", "Receipt quantity must be positive and rate cannot be negative.", 400);
          const item = (await client.query<{ base_unit_id: string; tracking: "none" | "lot" | "serial" }>("SELECT base_unit_id, tracking FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, l.itemId])).rows[0];
          if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
          const key = await ensureStockKey(client, auth.session.companyId, l.itemId, item.tracking, l.trackingCode, l.expiresOn);
          const lineId = newUuid();
          const net = D(l.qty).mul(D(l.rate));
          await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor, rate, net) VALUES ($1,$2,$3,$4,$5,$6,$7,$7,1,$8,$9)`, [auth.session.companyId, lineId, docId, i + 1, l.itemId, item.base_unit_id, q6(l.qty), q6(l.rate), m2(net)]);
          await applyMovementLeg(client, auth.session.companyId, rev, i + 1, { lineId, itemId: l.itemId, keyId: key.id, locationId: targetLoc, deltaQty: q6(l.qty), unitCost: q6(l.rate), affectsOwnedCost: true });
        }
        if (d.poDocId) {
          await client.query("UPDATE inv.document SET state = 'partial' WHERE company_id = $1 AND id = $2 AND state = 'confirmed'", [auth.session.companyId, d.poDocId]);
        }
        await recordAudit(client, auth.session.companyId, auth.session.principalId, cmdId, "grn.receive", docId, null, { num, hold: d.sendToHold });
        return { documentId: docId, number: num, rev };
      }

      if (d.action === "inspect") {
        const passed = D(d.passedQty);
        const rejected = D(d.rejectedQty);
        if (passed.lt(0) || rejected.lt(0) || passed.plus(rejected).lte(0)) {
          throw new AppError("INVALID_QTY", "Enter non-negative passed/rejected quantities with a positive total.", 400);
        }
        const holdLoc = await ensureWarehouseHoldLocation(client, auth.session.companyId, d.warehouseId);
        const sellLoc = await ensureWarehouseSellableLocation(client, auth.session.companyId, d.warehouseId);
        const item = (await client.query<{ tracking: "none" | "lot" | "serial" }>("SELECT tracking FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.itemId])).rows[0];
        if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
        const key = await ensureStockKey(client, auth.session.companyId, d.itemId, item.tracking, "");

        await client.query(
          `INSERT INTO inv.inspection_split (company_id, doc_id, source_line_id, passed_qty, rejected_qty, pending_qty, disposition, notes)
           VALUES ($1,$2,$3,$4,$5,0,$6,$7)`,
          [auth.session.companyId, d.grnDocId, d.sourceLineId, q6(passed), q6(rejected), rejected.eq(0) ? "pass" : passed.eq(0) ? "reject" : "mixed", d.notes ?? null],
        );
        if (passed.gt(0)) {
          const rev = await advanceStreamRevision(client, auth.session.companyId, cmdId, lock.deviceId, auth.session.principalId, "inspect", hash, { status: "applied", documentId: d.grnDocId }, [{ type: "document", id: d.grnDocId }]);
          const outMv = await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId: d.sourceLineId, itemId: d.itemId, keyId: key.id, locationId: holdLoc, deltaQty: q6(passed.neg()), affectsOwnedCost: false });
          await applyMovementLeg(client, auth.session.companyId, rev, 2, { lineId: d.sourceLineId, itemId: d.itemId, keyId: key.id, locationId: sellLoc, deltaQty: q6(passed), explicitValueDelta: q6(D(outMv.valueDelta).neg()), affectsOwnedCost: false });
        }
        return { inspected: true, passed: q6(passed), rejected: q6(rejected) };
      }

      if (d.action === "bill_post") {
        // ZERO stock movement legs — financial payable only!
        const dup = await client.query(
          "SELECT 1 FROM inv.document WHERE company_id = $1 AND kind = 'purchase_bill' AND party_id = $2 AND lower(coalesce(external_ref,'')) = lower($3) LIMIT 1",
          [auth.session.companyId, d.partyId, d.externalRef],
        );
        if (dup.rows.length > 0) {
          throw new AppError("DUPLICATE_SUPPLIER_BILL", `Supplier bill reference '${d.externalRef}' already exists for this supplier.`, 409);
        }
        const net = D(d.amount);
        const tax = D(d.taxAmount);
        const total = net.plus(tax);
        if (total.lte(0)) throw new AppError("INVALID_AMOUNT", "Bill total must be positive.", 400);
        const docId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "purchase_bill", day);
        const rev = await advanceStreamRevision(client, auth.session.companyId, cmdId, lock.deviceId, auth.session.principalId, "bill_post", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, external_ref, source_cmd, snapshot, posted_at) VALUES ($1,$2,'purchase_bill','posted',$3,$4,$5,$6,$7,$8::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, d.partyId, d.externalRef, cmdId, JSON.stringify({ grnDocId: d.grnDocId ?? null, net: m2(net), tax: m2(tax), total: m2(total), notes: d.notes ?? "" })]);
        await client.query(`INSERT INTO inv.open_amount (company_id, doc_id, party_id, side, amount, due_on) VALUES ($1,$2,$3,'AP',$4,$5)`, [auth.session.companyId, docId, d.partyId, m2(total), d.dueOn ?? day]);
        await recordAudit(client, auth.session.companyId, auth.session.principalId, cmdId, "purchase_bill.post", docId, null, { num, total: m2(total) });
        return { documentId: docId, number: num, rev, total: m2(total) };
      }

      if (d.action === "return_post") {
        const qty = D(d.qty);
        if (qty.lte(0) || D(d.rate).lt(0)) throw new AppError("INVALID_QTY", "Return quantity must be positive and rate cannot be negative.", 400);
        const locId = d.sourceBucket === "hold"
          ? await ensureWarehouseHoldLocation(client, auth.session.companyId, d.warehouseId)
          : await ensureWarehouseSellableLocation(client, auth.session.companyId, d.warehouseId);
        const item = (await client.query<{ base_unit_id: string; tracking: "none" | "lot" | "serial" }>("SELECT base_unit_id, tracking FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.itemId])).rows[0];
        if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
        const key = await ensureStockKey(client, auth.session.companyId, d.itemId, item.tracking, d.trackingCode);
        const docId = newUuid();
        const lineId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "purchase_return", day);
        const rev = await advanceStreamRevision(client, auth.session.companyId, cmdId, lock.deviceId, auth.session.principalId, "return_post", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, source_cmd, snapshot, posted_at) VALUES ($1,$2,'purchase_return','posted',$3,$4,$5,$6,$7::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, d.partyId, cmdId, JSON.stringify({ reason: d.reason })]);
        await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor, rate, net) VALUES ($1,$2,$3,1,$4,$5,$6,$6,1,$7,$8)`, [auth.session.companyId, lineId, docId, d.itemId, item.base_unit_id, q6(qty), q6(d.rate), m2(qty.mul(D(d.rate)))]);
        await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId, itemId: d.itemId, keyId: key.id, locationId: locId, deltaQty: q6(qty.neg()), affectsOwnedCost: true });
        return { documentId: docId, number: num, rev };
      }

      if (d.action === "doc_cancel") {
        const doc = (
          await client.query<{ id: string; state: string; number: string | null }>(
            "SELECT id, state, number FROM inv.document WHERE company_id = $1 AND id = $2 FOR UPDATE",
            [auth.session.companyId, d.docId],
          )
        ).rows[0];
        if (!doc) throw new AppError("DOC_NOT_FOUND", "Document not found.", 404);
        if (doc.state === "cancelled" || doc.state === "reversed") {
          throw new AppError("ALREADY_CANCELLED", "Document is already cancelled.", 409);
        }
        const paidCheck = await client.query<{ paid: string }>(
          `SELECT coalesce(sum(a.amount), 0)::text AS paid
           FROM inv.allocation a
           WHERE a.company_id = $1 AND (a.debit_doc = $2 OR a.credit_doc = $2) AND a.voids IS NULL
             AND NOT EXISTS (SELECT 1 FROM inv.allocation v WHERE v.company_id = a.company_id AND v.voids = a.id)`,
          [auth.session.companyId, d.docId],
        );
        if (D(paidCheck.rows[0]?.paid ?? "0").gt(0)) {
          throw new AppError("HAS_PAYMENTS", "Cannot cancel a document that has payments or credits allocated. Reverse the allocation first.", 409);
        }

        // 1. Reverse any stock movement legs posted by this purchase document
        const origLegs = (
          await client.query<{
            line_id: string;
            item_id: string;
            key_id: string;
            location_id: string;
            delta: string;
            value_delta: string;
          }>(
            `SELECT m.line_id, m.item_id, m.key_id, m.location_id, m.delta::text, m.value_delta::text
             FROM inv.movement m
             JOIN inv.doc_line dl ON dl.company_id = m.company_id AND dl.id = m.line_id
             WHERE m.company_id = $1 AND dl.doc_id = $2
             ORDER BY m.rev, m.leg`,
            [auth.session.companyId, d.docId],
          )
        ).rows;
        let rev: string | undefined;
        let reversedLegs = 0;
        if (origLegs.length > 0) {
          rev = await advanceStreamRevision(
            client,
            auth.session.companyId,
            cmdId,
            lock.deviceId,
            auth.session.principalId,
            "doc_cancel_reverse",
            hash,
            { status: "applied", documentId: d.docId, number: doc.number },
            [{ type: "document", id: d.docId }],
          );
          let legNo = 1;
          for (const leg of origLegs) {
            const origDelta = D(leg.delta);
            const revDelta = origDelta.neg();
            const unitCost = origDelta.eq(0)
              ? "0"
              : q6(D(leg.value_delta).div(origDelta).abs());
            await applyMovementLeg(client, auth.session.companyId, rev, legNo++, {
              lineId: leg.line_id,
              itemId: leg.item_id,
              keyId: leg.key_id,
              locationId: leg.location_id,
              deltaQty: q6(revDelta),
              unitCost,
              affectsOwnedCost: true,
            });
            reversedLegs++;
          }
        }

        // 2. If this posted bill opened an AP balance, offset it with a linked reversal credit
        const openRow = (
          await client.query<{ party_id: string; side: string; amount: string }>(
            "SELECT party_id, side, amount::text FROM inv.open_amount WHERE company_id = $1 AND doc_id = $2 FOR UPDATE",
            [auth.session.companyId, d.docId],
          )
        ).rows[0];
        let apReversed = false;
        if (openRow && openRow.side === "AP") {
          const creditDocId = newUuid();
          const creditNum = await nextDocNumber(client, auth.session.companyId, "vendor_credit", day);
          await client.query(
            `INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, reverses_id, source_cmd, snapshot, posted_at)
             VALUES ($1,$2,'vendor_credit','posted',$3,$4,$5,$6,$7,$8::jsonb,clock_timestamp())`,
            [
              auth.session.companyId,
              creditDocId,
              creditNum,
              day,
              openRow.party_id,
              d.docId,
              cmdId,
              JSON.stringify({ autoCancelReversal: true, cancelledDocNumber: doc.number, reason: d.reason }),
            ],
          );
          await client.query(
            "INSERT INTO inv.open_amount (company_id, doc_id, party_id, side, amount, due_on) VALUES ($1,$2,$3,'supplier_credit',$4,$5)",
            [auth.session.companyId, creditDocId, openRow.party_id, openRow.amount, day],
          );
          await client.query(
            `INSERT INTO inv.allocation (company_id, party_id, debit_doc, credit_doc, settlement_doc, amount)
             VALUES ($1,$2,$3,$4,$4,$5)`,
            [auth.session.companyId, openRow.party_id, d.docId, creditDocId, openRow.amount],
          );
          apReversed = true;
        }

        await client.query(
          `UPDATE inv.document
           SET state = 'cancelled',
               snapshot = coalesce(snapshot, '{}'::jsonb) || jsonb_build_object('cancelReason', $3::text, 'cancelledAt', now()::text, 'reversedLegs', $4::int, 'apReversed', $5::boolean),
               version = version + 1
           WHERE company_id = $1 AND id = $2`,
          [auth.session.companyId, d.docId, d.reason, reversedLegs, apReversed],
        );
        await recordAudit(client, auth.session.companyId, auth.session.principalId, cmdId, "doc_cancel", d.docId, d.reason, { from: doc.state, to: "cancelled", reason: d.reason, reversedLegs, apReversed });
        return { documentId: d.docId, number: doc.number, state: "cancelled", reversedLegs, apReversed, rev };
      }

      // Vendor credit (P06)
      const amt = D(d.amount);
      if (amt.lte(0)) throw new AppError("INVALID_AMOUNT", "Credit amount must be positive.", 400);
      const docId = newUuid();
      const num = await nextDocNumber(client, auth.session.companyId, "vendor_credit", day);
      await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, snapshot, posted_at) VALUES ($1,$2,'vendor_credit','posted',$3,$4,$5,$6::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, d.partyId, JSON.stringify({ returnDocId: d.returnDocId ?? null, notes: d.notes ?? "", amount: m2(amt) })]);
      await client.query(`INSERT INTO inv.open_amount (company_id, doc_id, party_id, side, amount, due_on) VALUES ($1,$2,$3,'supplier_credit',$4,$5)`, [auth.session.companyId, docId, d.partyId, m2(amt), day]);
      return { documentId: docId, number: num, amount: m2(amt) };
    });
    return NextResponse.json({ ok: true, ...out }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
