import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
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
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;
  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const docs = await client.query(
        `SELECT d.id, d.kind, d.state, d.number, d.business_date::text, d.party_id, d.snapshot,
                p.name AS party_name,
                coalesce((SELECT sum(dl.base_qty) FROM inv.doc_line dl WHERE dl.company_id = d.company_id AND dl.doc_id = d.id), 0)::text AS total_qty,
                coalesce((SELECT sum(coalesce(dl.net, dl.base_qty * coalesce(dl.rate, 0)) + coalesce(dl.tax, 0)) FROM inv.doc_line dl WHERE dl.company_id = d.company_id AND dl.doc_id = d.id), 0)::text AS total_amount
         FROM inv.document d
         LEFT JOIN inv.party p ON (p.company_id, p.id) = (d.company_id, d.party_id)
         WHERE d.company_id = $1 AND d.kind IN ('quote','sale_order','dispatch','invoice','sell_now','sales_return','credit_note')
         ORDER BY d.business_date DESC, d.posted_at DESC NULLS LAST, d.id DESC LIMIT 200`,
        [auth.session.companyId],
      );
      const shipments = await client.query("SELECT * FROM inv.shipment WHERE company_id = $1 ORDER BY sealed_at DESC NULLS LAST LIMIT 50", [auth.session.companyId]);
      const externalSupplies = await client.query(
        `SELECT es.*, p.name AS supplier_name
         FROM inv.external_supply es JOIN inv.party p ON (p.company_id, p.id) = (es.company_id, es.supplier_id)
         WHERE es.company_id = $1 ORDER BY es.created_at DESC LIMIT 50`,
        [auth.session.companyId],
      );
      return { documents: docs.rows, shipments: shipments.rows, externalSupplies: externalSupplies.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("quote_save"),
    partyId: z.string().uuid(),
    validUntil: z.string().optional(),
    lines: z.array(z.strictObject({ itemId: z.string().uuid(), qty: z.string(), rate: z.string(), taxRate: z.coerce.number().min(0).max(100).default(18) })).min(1),
  }),
  z.strictObject({
    action: z.literal("order_confirm"),
    partyId: z.string().uuid(),
    warehouseId: z.string().uuid(),
    reserveStock: z.boolean().default(true),
    lines: z.array(z.strictObject({ itemId: z.string().uuid(), qty: z.string(), rate: z.string(), taxRate: z.coerce.number().min(0).max(100).default(18) })).min(1),
  }),
  z.strictObject({
    action: z.literal("dispatch_post"),
    partyId: z.string().uuid(),
    warehouseId: z.string().uuid(),
    itemId: z.string().uuid(),
    qty: z.string(),
    rate: z.string(),
    trackingCode: z.string().optional(),
  }),
  z.strictObject({
    action: z.literal("sell_now"),
    commandId: z.string().uuid().optional(),
    partyId: z.string().uuid(),
    warehouseId: z.string().uuid(),
    itemId: z.string().uuid(),
    qty: z.string(),
    rate: z.string(),
    taxRate: z.coerce.number().min(0).max(100).default(18),
    trackingCode: z.string().optional(),
  }),
  z.strictObject({
    action: z.literal("invoice_only"),
    partyId: z.string().uuid(),
    amount: z.string(),
    taxAmount: z.string().default("0"),
    dispatchDocId: z.string().uuid().optional().nullable(),
    dueOn: z.string().optional(),
  }),
  z.strictObject({
    action: z.literal("return_receive"),
    partyId: z.string().uuid(),
    warehouseId: z.string().uuid(),
    itemId: z.string().uuid(),
    qty: z.string(),
    rate: z.string(),
    reason: z.string().trim().min(2).max(300),
    trackingCode: z.string().optional(),
  }),
  z.strictObject({
    action: z.literal("credit_note"),
    partyId: z.string().uuid(),
    amount: z.string(),
    notes: z.string().max(300).optional(),
  }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireOwnerCompany(req, { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  const d = parsed.data;
  try {
    const out = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const cmdId = "commandId" in d && d.commandId ? d.commandId : newUuid();
      const hash = hashPayload(`sales.${d.action}`, d);
      const lock = await lockStreamAndCheckReplay(client, auth.session.companyId, auth.session.principalId, cmdId, `sales.${d.action}`, hash);
      if (lock.replayed) return { replayed: true, ...lock.replayed };
      const day = todayInTimezone(lock.company.timezone);

      if (d.action === "quote_save") {
        const docId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "quote", day);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, snapshot, posted_at) VALUES ($1,$2,'quote','confirmed',$3,$4,$5,$6::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, d.partyId, JSON.stringify({ validUntil: d.validUntil ?? null })]);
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

      if (d.action === "order_confirm") {
        const docId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "sale_order", day);
        const locId = await ensureWarehouseSellableLocation(client, auth.session.companyId, d.warehouseId);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, snapshot, posted_at) VALUES ($1,$2,'sale_order','confirmed',$3,$4,$5,$6::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, d.partyId, JSON.stringify({ warehouseId: d.warehouseId })]);
        let reservedTotal = D(0);
        for (let i = 0; i < d.lines.length; i++) {
          const l = d.lines[i]!;
          const item = (await client.query<{ base_unit_id: string; tracking: "none" | "lot" | "serial" }>("SELECT base_unit_id, tracking FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, l.itemId])).rows[0];
          if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
          const lineId = newUuid();
          const net = D(l.qty).mul(D(l.rate));
          const tax = net.mul(D(l.taxRate)).div(100);
          await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor, rate, net, tax) VALUES ($1,$2,$3,$4,$5,$6,$7,$7,1,$8,$9,$10)`, [auth.session.companyId, lineId, docId, i + 1, l.itemId, item.base_unit_id, q6(l.qty), q6(l.rate), m2(net), m2(tax)]);
          if (d.reserveStock && item.tracking === "none") {
            const key = await ensureStockKey(client, auth.session.companyId, l.itemId, "none", "");
            const bal = (await client.query<{ qty: string; reserved: string }>("SELECT qty::text, reserved::text FROM inv.balance WHERE company_id = $1 AND key_id = $2 AND location_id = $3 FOR UPDATE", [auth.session.companyId, key.id, locId])).rows[0];
            const avail = bal ? D(bal.qty).minus(D(bal.reserved)) : D(0);
            const toRes = D(l.qty).lt(avail) ? D(l.qty) : avail;
            if (toRes.gt(0)) {
              await client.query("UPDATE inv.balance SET reserved = reserved + $4 WHERE company_id = $1 AND key_id = $2 AND location_id = $3", [auth.session.companyId, key.id, locId, q6(toRes)]);
              await client.query("INSERT INTO inv.reservation (company_id, line_id, item_id, key_id, location_id, qty) VALUES ($1,$2,$3,$4,$5,$6)", [auth.session.companyId, lineId, l.itemId, key.id, locId, q6(toRes)]);
              reservedTotal = reservedTotal.plus(toRes);
            }
          }
        }
        return { documentId: docId, number: num, reservedQty: q6(reservedTotal) };
      }

      if (d.action === "dispatch_post" || d.action === "sell_now") {
        const qty = D(d.qty);
        if (qty.lte(0) || D(d.rate).lt(0)) throw new AppError("INVALID_QTY", "Quantity must be positive and rate cannot be negative.", 400);
        const locId = await ensureWarehouseSellableLocation(client, auth.session.companyId, d.warehouseId);
        const item = (await client.query<{ base_unit_id: string; tracking: "none" | "lot" | "serial" }>("SELECT base_unit_id, tracking FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.itemId])).rows[0];
        if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
        const key = await ensureStockKey(client, auth.session.companyId, d.itemId, item.tracking, d.trackingCode);
        if (key.blocked) throw new AppError("STOCK_BLOCKED", "Lot/serial is on recall hold.", 409);

        const net = qty.mul(D(d.rate));
        const taxRate = d.action === "sell_now" ? d.taxRate : 0;
        const tax = net.mul(D(taxRate)).div(100);
        const total = net.plus(tax);

        const docId = newUuid();
        const lineId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, d.action === "sell_now" ? "invoice" : "dispatch", day);
        const rev = await advanceStreamRevision(client, auth.session.companyId, cmdId, lock.deviceId, auth.session.principalId, d.action, hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, source_cmd, snapshot, posted_at) VALUES ($1,$2,$3,'posted',$4,$5,$6,$7,$8::jsonb,clock_timestamp())`, [auth.session.companyId, docId, d.action === "sell_now" ? "sell_now" : "dispatch", num, day, d.partyId, cmdId, JSON.stringify({ net: m2(net), tax: m2(tax), total: m2(total) })]);
        await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor, rate, net, tax) VALUES ($1,$2,$3,1,$4,$5,$6,$6,1,$7,$8,$9)`, [auth.session.companyId, lineId, docId, d.itemId, item.base_unit_id, q6(qty), q6(d.rate), m2(net), m2(tax)]);
        await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId, itemId: d.itemId, keyId: key.id, locationId: locId, deltaQty: q6(qty.neg()), affectsOwnedCost: true });

        if (d.action === "sell_now") {
          await client.query(`INSERT INTO inv.open_amount (company_id, doc_id, party_id, side, amount, due_on) VALUES ($1,$2,$3,'AR',$4,$5)`, [auth.session.companyId, docId, d.partyId, m2(total), day]);
          await client.query(`INSERT INTO inv.tax_line (company_id, doc_id, doc_line_id, rate, taxable_amount, igst) VALUES ($1,$2,$3,$4,$5,$6)`, [auth.session.companyId, docId, lineId, taxRate, m2(net), m2(tax)]);
        }
        await recordAudit(client, auth.session.companyId, auth.session.principalId, cmdId, d.action, docId, null, { num, total: m2(total) });
        return { documentId: docId, number: num, rev, total: m2(total) };
      }

      if (d.action === "invoice_only") {
        // ZERO stock legs — financial receivable only!
        const net = D(d.amount);
        const tax = D(d.taxAmount);
        const total = net.plus(tax);
        if (total.lte(0)) throw new AppError("INVALID_AMOUNT", "Invoice total must be positive.", 400);
        const docId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "invoice", day);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, snapshot, posted_at) VALUES ($1,$2,'invoice','posted',$3,$4,$5,$6::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, d.partyId, JSON.stringify({ dispatchDocId: d.dispatchDocId ?? null, net: m2(net), tax: m2(tax), total: m2(total) })]);
        await client.query(`INSERT INTO inv.open_amount (company_id, doc_id, party_id, side, amount, due_on) VALUES ($1,$2,$3,'AR',$4,$5)`, [auth.session.companyId, docId, d.partyId, m2(total), d.dueOn ?? day]);
        return { documentId: docId, number: num, total: m2(total) };
      }

      if (d.action === "return_receive") {
        const qty = D(d.qty);
        if (qty.lte(0) || D(d.rate).lt(0)) throw new AppError("INVALID_QTY", "Return quantity must be positive and rate cannot be negative.", 400);
        const holdLoc = await ensureWarehouseHoldLocation(client, auth.session.companyId, d.warehouseId);
        const item = (await client.query<{ base_unit_id: string; tracking: "none" | "lot" | "serial" }>("SELECT base_unit_id, tracking FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.itemId])).rows[0];
        if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
        const key = await ensureStockKey(client, auth.session.companyId, d.itemId, item.tracking, d.trackingCode);
        const docId = newUuid();
        const lineId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "sales_return", day);
        const rev = await advanceStreamRevision(client, auth.session.companyId, cmdId, lock.deviceId, auth.session.principalId, "sales_return", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, source_cmd, snapshot, posted_at) VALUES ($1,$2,'sales_return','posted',$3,$4,$5,$6,$7::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, d.partyId, cmdId, JSON.stringify({ reason: d.reason })]);
        await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor, rate, net) VALUES ($1,$2,$3,1,$4,$5,$6,$6,1,$7,$8)`, [auth.session.companyId, lineId, docId, d.itemId, item.base_unit_id, q6(qty), q6(d.rate), m2(qty.mul(D(d.rate)))]);
        await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId, itemId: d.itemId, keyId: key.id, locationId: holdLoc, deltaQty: q6(qty), unitCost: q6(d.rate), affectsOwnedCost: true });
        return { documentId: docId, number: num, rev };
      }

      // Credit note (S08)
      const amt = D(d.amount);
      if (amt.lte(0)) throw new AppError("INVALID_AMOUNT", "Credit note amount must be positive.", 400);
      const docId = newUuid();
      const num = await nextDocNumber(client, auth.session.companyId, "credit_note", day);
      await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, snapshot, posted_at) VALUES ($1,$2,'credit_note','posted',$3,$4,$5,$6::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, d.partyId, JSON.stringify({ notes: d.notes ?? "", amount: m2(amt) })]);
      await client.query(`INSERT INTO inv.open_amount (company_id, doc_id, party_id, side, amount, due_on) VALUES ($1,$2,$3,'customer_credit',$4,$5)`, [auth.session.companyId, docId, d.partyId, m2(amt), day]);
      return { documentId: docId, number: num, amount: m2(amt) };
    });
    return NextResponse.json({ ok: true, ...out }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
