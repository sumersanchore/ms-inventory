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

function extractStateCode(gstin: string | null | undefined, addrState: string | null | undefined): string | null {
  if (addrState && /^\d{2}$/.test(addrState.trim())) return addrState.trim();
  if (gstin && /^\d{2}/.test(gstin.trim())) return gstin.trim().slice(0, 2);
  return null;
}

export async function GET(req: NextRequest) {
  const auth = await requireModulePermission(req, "sales", "view");
  if (!auth.ok) return auth.response;
  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const companyRes = await client.query(
        `SELECT c.legal_name, s.trade_name, s.gstin, s.state_code, s.address, s.pin_code, s.phone, s.email, s.tax_status,
                s.preferences->'billing' AS billing
         FROM inv.company c
         LEFT JOIN inv.company_settings s ON s.company_id = c.id
         WHERE c.id = $1`,
        [auth.session.companyId],
      );
      const company = companyRes.rows[0] ?? {
        legal_name: auth.session.legalName,
        trade_name: null,
        gstin: null,
        state_code: null,
        address: null,
        pin_code: null,
        phone: null,
        email: null,
        tax_status: "unregistered",
      };

      const docs = await client.query(
        `SELECT d.id, d.kind, d.state, d.number, d.business_date::text, d.party_id, d.snapshot,
                p.name AS party_name,
                p.gstin AS party_gstin,
                p.phone AS party_phone,
                p.email AS party_email,
                (SELECT concat_ws(', ', pa.line1, pa.city, pa.pin_code)
                 FROM inv.party_address pa
                 WHERE pa.company_id = p.company_id AND pa.party_id = p.id
                 ORDER BY CASE WHEN pa.kind = 'billing' THEN 0 ELSE 1 END LIMIT 1) AS party_address,
                (SELECT pa.state_code
                 FROM inv.party_address pa
                 WHERE pa.company_id = p.company_id AND pa.party_id = p.id
                 ORDER BY CASE WHEN pa.kind = 'billing' THEN 0 ELSE 1 END LIMIT 1) AS party_state_code,
                oa.amount::text AS open_amount,
                oa.due_on::text AS due_on,
                coalesce((
                  SELECT sum(a.amount)
                  FROM inv.allocation a
                  WHERE a.company_id = d.company_id AND a.debit_doc = d.id
                    AND a.voids IS NULL
                    AND NOT EXISTS (SELECT 1 FROM inv.allocation v WHERE v.company_id = a.company_id AND v.voids = a.id)
                ), 0)::text AS paid_amount,
                coalesce((SELECT sum(dl.base_qty) FROM inv.doc_line dl WHERE dl.company_id = d.company_id AND dl.doc_id = d.id), 0)::text AS total_qty,
                coalesce((SELECT sum(coalesce(dl.net, dl.base_qty * coalesce(dl.rate, 0)) + coalesce(dl.tax, 0)) FROM inv.doc_line dl WHERE dl.company_id = d.company_id AND dl.doc_id = d.id), 0)::text AS total_amount
         FROM inv.document d
         LEFT JOIN inv.party p ON (p.company_id, p.id) = (d.company_id, d.party_id)
         LEFT JOIN inv.open_amount oa ON (oa.company_id, oa.doc_id) = (d.company_id, d.id)
         WHERE d.company_id = $1 AND d.kind IN ('quote','sale_order','dispatch','invoice','sell_now','sales_return','credit_note')
         ORDER BY d.business_date DESC, d.posted_at DESC NULLS LAST, d.id DESC LIMIT 200`,
        [auth.session.companyId],
      );

      const docIds = docs.rows.map((r: { id: string }) => r.id);
      const linesByDoc = new Map<string, Record<string, unknown>[]>();
      if (docIds.length > 0) {
        const linesRes = await client.query(
          `SELECT dl.doc_id, dl.id, dl.pos, dl.item_id, dl.entered::text AS qty, dl.rate::text, dl.net::text, dl.tax::text,
                  i.sku, i.name AS item_name, u.symbol AS unit_symbol,
                  coalesce(tl.hsn_sac, ip.hsn_sac) AS hsn_sac,
                  tl.rate::text AS tax_rate,
                  coalesce(tl.cgst, 0)::text AS cgst,
                  coalesce(tl.sgst, 0)::text AS sgst,
                  coalesce(tl.igst, 0)::text AS igst
           FROM inv.doc_line dl
           JOIN inv.item i ON (i.company_id, i.id) = (dl.company_id, dl.item_id)
           JOIN inv.unit u ON (u.company_id, u.id) = (dl.company_id, dl.unit_id)
           LEFT JOIN inv.item_profile ip ON (ip.company_id, ip.item_id) = (i.company_id, i.id)
           LEFT JOIN inv.tax_line tl ON (tl.company_id, tl.doc_line_id) = (dl.company_id, dl.id)
           WHERE dl.company_id = $1 AND dl.doc_id = ANY($2::uuid[])
           ORDER BY dl.doc_id, dl.pos ASC`,
          [auth.session.companyId, docIds],
        );
        for (const row of linesRes.rows as ({ doc_id: string } & Record<string, unknown>)[]) {
          const list = linesByDoc.get(row.doc_id) ?? [];
          list.push(row);
          linesByDoc.set(row.doc_id, list);
        }
      }

      const today = todayInTimezone();
      const enrichedDocs = docs.rows.map((r: Record<string, unknown>) => {
        const id = String(r.id);
        const kind = String(r.kind);
        const openAmt = r.open_amount != null ? D(String(r.open_amount)) : null;
        const paidAmt = D(String(r.paid_amount ?? "0"));
        const balance = openAmt ? (openAmt.minus(paidAmt).gt(0) ? openAmt.minus(paidAmt) : D(0)) : D(0);
        const dueOn = r.due_on ? String(r.due_on) : null;
        let paymentStatus = "na";
        if (kind === "invoice" || kind === "sell_now") {
          if (openAmt && balance.lte(0)) paymentStatus = "paid";
          else if (paidAmt.gt(0) && balance.gt(0)) paymentStatus = dueOn && dueOn < today ? "overdue" : "partial";
          else if (openAmt && balance.gt(0)) paymentStatus = dueOn && dueOn < today ? "overdue" : "unpaid";
          else paymentStatus = "paid";
        }
        return {
          ...r,
          paid_amount: m2(paidAmt),
          balance_due: m2(balance),
          payment_status: paymentStatus,
          lines: linesByDoc.get(id) ?? [],
        };
      });

      const shipments = await client.query("SELECT * FROM inv.shipment WHERE company_id = $1 ORDER BY sealed_at DESC NULLS LAST LIMIT 50", [auth.session.companyId]);
      const externalSupplies = await client.query(
        `SELECT es.*, p.name AS supplier_name
         FROM inv.external_supply es JOIN inv.party p ON (p.company_id, p.id) = (es.company_id, es.supplier_id)
         WHERE es.company_id = $1 ORDER BY es.created_at DESC LIMIT 50`,
        [auth.session.companyId],
      );
      return { company, documents: enrichedDocs, shipments: shipments.rows, externalSupplies: externalSupplies.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

const invoiceLineSchema = z.strictObject({
  itemId: z.string().uuid(),
  qty: z.string(),
  rate: z.string(),
  discountPct: z.coerce.number().min(0).max(100).default(0),
  taxRate: z.coerce.number().min(0).max(100).default(18),
  trackingCode: z.string().max(120).optional(),
  hsnSac: z.string().max(20).optional(),
});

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
    // Multi-line invoice support
    lines: z.array(invoiceLineSchema).min(1).optional(),
    // Legacy single-item support (kept for backwards compatibility)
    itemId: z.string().uuid().optional(),
    qty: z.string().optional(),
    rate: z.string().optional(),
    taxRate: z.coerce.number().min(0).max(100).default(18),
    trackingCode: z.string().optional(),
    // Invoice metadata & charges
    dueOn: z.string().optional(),
    terms: z.string().max(60).optional(),
    poRef: z.string().max(80).optional(),
    vehicleNo: z.string().max(60).optional(),
    notes: z.string().max(400).optional(),
    freight: z.coerce.number().min(0).default(0),
    roundOff: z.boolean().default(false),
    sourceDocId: z.string().uuid().optional().nullable(),
  }),
  z.strictObject({
    action: z.literal("invoice_only"),
    partyId: z.string().uuid(),
    amount: z.string().optional(),
    taxAmount: z.string().default("0"),
    taxRate: z.coerce.number().min(0).max(100).default(18),
    lines: z.array(invoiceLineSchema).min(1).optional(),
    dispatchDocId: z.string().uuid().optional().nullable(),
    dueOn: z.string().optional(),
    terms: z.string().max(60).optional(),
    poRef: z.string().max(80).optional(),
    vehicleNo: z.string().max(60).optional(),
    notes: z.string().max(400).optional(),
    freight: z.coerce.number().min(0).default(0),
    roundOff: z.boolean().default(false),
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
  z.strictObject({
    action: z.literal("doc_cancel"),
    docId: z.string().uuid(),
    reason: z.string().trim().max(300).default("Cancelled by owner"),
  }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireModulePermission(req, "sales", "create", { requireWrite: true });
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

      if (d.action === "dispatch_post") {
        const qty = D(d.qty);
        if (qty.lte(0) || D(d.rate).lt(0)) throw new AppError("INVALID_QTY", "Quantity must be positive and rate cannot be negative.", 400);
        const locId = await ensureWarehouseSellableLocation(client, auth.session.companyId, d.warehouseId);
        const item = (await client.query<{ base_unit_id: string; tracking: "none" | "lot" | "serial" }>("SELECT base_unit_id, tracking FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.itemId])).rows[0];
        if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
        const key = await ensureStockKey(client, auth.session.companyId, d.itemId, item.tracking, d.trackingCode);
        if (key.blocked) throw new AppError("STOCK_BLOCKED", "Lot/serial is on recall hold.", 409);

        const net = qty.mul(D(d.rate));
        const docId = newUuid();
        const lineId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "dispatch", day);
        const rev = await advanceStreamRevision(client, auth.session.companyId, cmdId, lock.deviceId, auth.session.principalId, "dispatch_post", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, source_cmd, snapshot, posted_at) VALUES ($1,$2,'dispatch','posted',$3,$4,$5,$6,$7::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, d.partyId, cmdId, JSON.stringify({ net: m2(net), tax: "0.00", total: m2(net) })]);
        await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor, rate, net, tax) VALUES ($1,$2,$3,1,$4,$5,$6,$6,1,$7,$8,0)`, [auth.session.companyId, lineId, docId, d.itemId, item.base_unit_id, q6(qty), q6(d.rate), m2(net)]);
        await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId, itemId: d.itemId, keyId: key.id, locationId: locId, deltaQty: q6(qty.neg()), affectsOwnedCost: true });
        await recordAudit(client, auth.session.companyId, auth.session.principalId, cmdId, "dispatch_post", docId, null, { num, total: m2(net) });
        return { documentId: docId, number: num, rev, total: m2(net) };
      }

      if (d.action === "sell_now") {
        const linesInput = d.lines && d.lines.length > 0
          ? d.lines
          : d.itemId && d.qty && d.rate != null
            ? [{ itemId: d.itemId, qty: d.qty, rate: d.rate, discountPct: 0, taxRate: d.taxRate, trackingCode: d.trackingCode }]
            : [];
        if (linesInput.length === 0) throw new AppError("INVALID_LINES", "Add at least one line item.", 400);

        const settingsRow = (await client.query<{ state_code: string | null; gstin: string | null }>("SELECT state_code, gstin FROM inv.company_settings WHERE company_id = $1", [auth.session.companyId])).rows[0];
        const partyRow = (await client.query<{ gstin: string | null; state_code: string | null }>(
          `SELECT p.gstin, (SELECT pa.state_code FROM inv.party_address pa WHERE pa.company_id = p.company_id AND pa.party_id = p.id ORDER BY CASE WHEN pa.kind = 'billing' THEN 0 ELSE 1 END LIMIT 1) AS state_code
           FROM inv.party p WHERE p.company_id = $1 AND p.id = $2`,
          [auth.session.companyId, d.partyId],
        )).rows[0];
        const sellerState = extractStateCode(settingsRow?.gstin, settingsRow?.state_code);
        const buyerState = extractStateCode(partyRow?.gstin, partyRow?.state_code);
        const intraState = Boolean(sellerState && buyerState && sellerState === buyerState);

        const locId = await ensureWarehouseSellableLocation(client, auth.session.companyId, d.warehouseId);
        const docId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "invoice", day);
        const rev = await advanceStreamRevision(client, auth.session.companyId, cmdId, lock.deviceId, auth.session.principalId, "sell_now", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);

        let grossTotal = D(0);
        let discountTotal = D(0);
        let netTotal = D(0);
        let cgstTotal = D(0);
        let sgstTotal = D(0);
        let igstTotal = D(0);

        const prepared: {
          lineId: string;
          pos: number;
          itemId: string;
          baseUnitId: string;
          keyId: string;
          hsnSac: string | null;
          qty: string;
          rate: string;
          net: string;
          tax: string;
          taxRate: number;
          cgst: string;
          sgst: string;
          igst: string;
        }[] = [];

        for (let i = 0; i < linesInput.length; i++) {
          const l = linesInput[i]!;
          const qty = D(l.qty);
          const rate = D(l.rate);
          if (qty.lte(0) || rate.lt(0)) throw new AppError("INVALID_QTY", "Quantity must be positive and rate cannot be negative.", 400);
          const item = (await client.query<{ base_unit_id: string; tracking: "none" | "lot" | "serial"; hsn_sac: string | null }>(
            `SELECT i.base_unit_id, i.tracking, ip.hsn_sac
             FROM inv.item i LEFT JOIN inv.item_profile ip ON (ip.company_id, ip.item_id) = (i.company_id, i.id)
             WHERE i.company_id = $1 AND i.id = $2`,
            [auth.session.companyId, l.itemId],
          )).rows[0];
          if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
          const key = await ensureStockKey(client, auth.session.companyId, l.itemId, item.tracking, l.trackingCode);
          if (key.blocked) throw new AppError("STOCK_BLOCKED", "Lot/serial is on recall hold.", 409);

          const gross = qty.mul(rate);
          const disc = gross.mul(D(l.discountPct ?? 0)).div(100);
          const net = gross.minus(disc);
          const tax = net.mul(D(l.taxRate)).div(100);
          const cgst = intraState ? tax.div(2) : D(0);
          const sgst = intraState ? tax.minus(cgst) : D(0);
          const igst = intraState ? D(0) : tax;

          grossTotal = grossTotal.plus(gross);
          discountTotal = discountTotal.plus(disc);
          netTotal = netTotal.plus(net);
          cgstTotal = cgstTotal.plus(cgst);
          sgstTotal = sgstTotal.plus(sgst);
          igstTotal = igstTotal.plus(igst);

          prepared.push({
            lineId: newUuid(),
            pos: i + 1,
            itemId: l.itemId,
            baseUnitId: item.base_unit_id,
            keyId: key.id,
            hsnSac: l.hsnSac ?? item.hsn_sac ?? null,
            qty: q6(qty),
            rate: q6(rate),
            net: m2(net),
            tax: m2(tax),
            taxRate: l.taxRate,
            cgst: m2(cgst),
            sgst: m2(sgst),
            igst: m2(igst),
          });
        }

        const taxTotal = cgstTotal.plus(sgstTotal).plus(igstTotal);
        const freight = D(d.freight ?? 0);
        const preRound = netTotal.plus(taxTotal).plus(freight);
        const grandTotal = d.roundOff ? preRound.toDecimalPlaces(0) : preRound;
        const roundDiff = grandTotal.minus(preRound);

        await client.query(
          `INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, source_cmd, snapshot, posted_at)
           VALUES ($1,$2,'sell_now','posted',$3,$4,$5,$6,$7::jsonb,clock_timestamp())`,
          [
            auth.session.companyId,
            docId,
            num,
            day,
            d.partyId,
            cmdId,
            JSON.stringify({
              gross: m2(grossTotal),
              discountTotal: m2(discountTotal),
              net: m2(netTotal),
              tax: m2(taxTotal),
              cgst: m2(cgstTotal),
              sgst: m2(sgstTotal),
              igst: m2(igstTotal),
              freight: m2(freight),
              roundOff: m2(roundDiff),
              total: m2(grandTotal),
              supplyType: intraState ? "intra" : "inter",
              dueOn: d.dueOn || day,
              terms: d.terms ?? "",
              poRef: d.poRef ?? "",
              vehicleNo: d.vehicleNo ?? "",
              notes: d.notes ?? "",
              sourceDocId: d.sourceDocId ?? null,
            }),
          ],
        );

        let leg = 1;
        for (const p of prepared) {
          await client.query(
            `INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor, rate, net, tax)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$7,1,$8,$9,$10)`,
            [auth.session.companyId, p.lineId, docId, p.pos, p.itemId, p.baseUnitId, p.qty, p.rate, p.net, p.tax],
          );
          await applyMovementLeg(client, auth.session.companyId, rev, leg++, {
            lineId: p.lineId,
            itemId: p.itemId,
            keyId: p.keyId,
            locationId: locId,
            deltaQty: q6(D(p.qty).neg()),
            affectsOwnedCost: true,
          });
          await client.query(
            `INSERT INTO inv.tax_line (company_id, doc_id, doc_line_id, hsn_sac, rate, taxable_amount, cgst, sgst, igst)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
            [auth.session.companyId, docId, p.lineId, p.hsnSac, p.taxRate, p.net, p.cgst, p.sgst, p.igst],
          );
        }

        await client.query(
          `INSERT INTO inv.open_amount (company_id, doc_id, party_id, side, amount, due_on) VALUES ($1,$2,$3,'AR',$4,$5)`,
          [auth.session.companyId, docId, d.partyId, m2(grandTotal), d.dueOn || day],
        );
        await recordAudit(client, auth.session.companyId, auth.session.principalId, cmdId, "sell_now", docId, null, {
          num,
          total: m2(grandTotal),
          lineCount: prepared.length,
        });
        return { documentId: docId, number: num, rev, total: m2(grandTotal) };
      }

      if (d.action === "invoice_only") {
        // ZERO stock legs — financial receivable only!
        const settingsRow = (await client.query<{ state_code: string | null; gstin: string | null }>("SELECT state_code, gstin FROM inv.company_settings WHERE company_id = $1", [auth.session.companyId])).rows[0];
        const partyRow = (await client.query<{ gstin: string | null; state_code: string | null }>(
          `SELECT p.gstin, (SELECT pa.state_code FROM inv.party_address pa WHERE pa.company_id = p.company_id AND pa.party_id = p.id ORDER BY CASE WHEN pa.kind = 'billing' THEN 0 ELSE 1 END LIMIT 1) AS state_code
           FROM inv.party p WHERE p.company_id = $1 AND p.id = $2`,
          [auth.session.companyId, d.partyId],
        )).rows[0];
        const sellerState = extractStateCode(settingsRow?.gstin, settingsRow?.state_code);
        const buyerState = extractStateCode(partyRow?.gstin, partyRow?.state_code);
        const intraState = Boolean(sellerState && buyerState && sellerState === buyerState);

        const docId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "invoice", day);

        let grossTotal = D(0);
        let discountTotal = D(0);
        let netTotal = D(0);
        let cgstTotal = D(0);
        let sgstTotal = D(0);
        let igstTotal = D(0);

        const hasLines = Boolean(d.lines && d.lines.length > 0);
        const prepared: {
          lineId: string;
          pos: number;
          itemId: string;
          baseUnitId: string;
          hsnSac: string | null;
          qty: string;
          rate: string;
          net: string;
          tax: string;
          taxRate: number;
          cgst: string;
          sgst: string;
          igst: string;
        }[] = [];

        if (hasLines) {
          for (let i = 0; i < d.lines!.length; i++) {
            const l = d.lines![i]!;
            const qty = D(l.qty);
            const rate = D(l.rate);
            if (qty.lte(0) || rate.lt(0)) throw new AppError("INVALID_QTY", "Quantity must be positive and rate cannot be negative.", 400);
            const item = (await client.query<{ base_unit_id: string; hsn_sac: string | null }>(
              `SELECT i.base_unit_id, ip.hsn_sac
               FROM inv.item i LEFT JOIN inv.item_profile ip ON (ip.company_id, ip.item_id) = (i.company_id, i.id)
               WHERE i.company_id = $1 AND i.id = $2`,
              [auth.session.companyId, l.itemId],
            )).rows[0];
            if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
            const gross = qty.mul(rate);
            const disc = gross.mul(D(l.discountPct ?? 0)).div(100);
            const net = gross.minus(disc);
            const tax = net.mul(D(l.taxRate)).div(100);
            const cgst = intraState ? tax.div(2) : D(0);
            const sgst = intraState ? tax.minus(cgst) : D(0);
            const igst = intraState ? D(0) : tax;

            grossTotal = grossTotal.plus(gross);
            discountTotal = discountTotal.plus(disc);
            netTotal = netTotal.plus(net);
            cgstTotal = cgstTotal.plus(cgst);
            sgstTotal = sgstTotal.plus(sgst);
            igstTotal = igstTotal.plus(igst);

            prepared.push({
              lineId: newUuid(),
              pos: i + 1,
              itemId: l.itemId,
              baseUnitId: item.base_unit_id,
              hsnSac: l.hsnSac ?? item.hsn_sac ?? null,
              qty: q6(qty),
              rate: q6(rate),
              net: m2(net),
              tax: m2(tax),
              taxRate: l.taxRate,
              cgst: m2(cgst),
              sgst: m2(sgst),
              igst: m2(igst),
            });
          }
        } else {
          netTotal = D(d.amount ?? "0");
          grossTotal = netTotal;
          const tax = D(d.taxAmount);
          cgstTotal = intraState ? tax.div(2) : D(0);
          sgstTotal = intraState ? tax.minus(cgstTotal) : D(0);
          igstTotal = intraState ? D(0) : tax;
        }

        const taxTotal = cgstTotal.plus(sgstTotal).plus(igstTotal);
        const freight = D(d.freight ?? 0);
        const preRound = netTotal.plus(taxTotal).plus(freight);
        const grandTotal = d.roundOff ? preRound.toDecimalPlaces(0) : preRound;
        const roundDiff = grandTotal.minus(preRound);

        if (grandTotal.lte(0)) throw new AppError("INVALID_AMOUNT", "Invoice total must be positive.", 400);

        await client.query(
          `INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, snapshot, posted_at)
           VALUES ($1,$2,'invoice','posted',$3,$4,$5,$6::jsonb,clock_timestamp())`,
          [
            auth.session.companyId,
            docId,
            num,
            day,
            d.partyId,
            JSON.stringify({
              dispatchDocId: d.dispatchDocId ?? null,
              gross: m2(grossTotal),
              discountTotal: m2(discountTotal),
              net: m2(netTotal),
              tax: m2(taxTotal),
              cgst: m2(cgstTotal),
              sgst: m2(sgstTotal),
              igst: m2(igstTotal),
              freight: m2(freight),
              roundOff: m2(roundDiff),
              total: m2(grandTotal),
              supplyType: intraState ? "intra" : "inter",
              dueOn: d.dueOn || day,
              terms: d.terms ?? "",
              poRef: d.poRef ?? "",
              vehicleNo: d.vehicleNo ?? "",
              notes: d.notes ?? "",
            }),
          ],
        );

        for (const p of prepared) {
          await client.query(
            `INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor, rate, net, tax)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$7,1,$8,$9,$10)`,
            [auth.session.companyId, p.lineId, docId, p.pos, p.itemId, p.baseUnitId, p.qty, p.rate, p.net, p.tax],
          );
          await client.query(
            `INSERT INTO inv.tax_line (company_id, doc_id, doc_line_id, hsn_sac, rate, taxable_amount, cgst, sgst, igst)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
            [auth.session.companyId, docId, p.lineId, p.hsnSac, p.taxRate, p.net, p.cgst, p.sgst, p.igst],
          );
        }

        await client.query(
          `INSERT INTO inv.open_amount (company_id, doc_id, party_id, side, amount, due_on) VALUES ($1,$2,$3,'AR',$4,$5)`,
          [auth.session.companyId, docId, d.partyId, m2(grandTotal), d.dueOn || day],
        );
        return { documentId: docId, number: num, total: m2(grandTotal) };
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

      if (d.action === "doc_cancel") {
        const doc = (
          await client.query<{
            id: string;
            kind: string;
            state: string;
            number: string | null;
            party_id: string | null;
          }>(
            "SELECT id, kind, state, number, party_id FROM inv.document WHERE company_id = $1 AND id = $2 FOR UPDATE",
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

        // 1. Reverse any stock movement legs posted by this document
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

        // 2. If this posted document opened an AR balance, offset it with a linked reversal credit
        const openRow = (
          await client.query<{ party_id: string; side: string; amount: string }>(
            "SELECT party_id, side, amount::text FROM inv.open_amount WHERE company_id = $1 AND doc_id = $2 FOR UPDATE",
            [auth.session.companyId, d.docId],
          )
        ).rows[0];
        let arReversed = false;
        if (openRow && openRow.side === "AR") {
          const creditDocId = newUuid();
          const creditNum = await nextDocNumber(client, auth.session.companyId, "credit_note", day);
          await client.query(
            `INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, reverses_id, source_cmd, snapshot, posted_at)
             VALUES ($1,$2,'credit_note','posted',$3,$4,$5,$6,$7,$8::jsonb,clock_timestamp())`,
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
            "INSERT INTO inv.open_amount (company_id, doc_id, party_id, side, amount, due_on) VALUES ($1,$2,$3,'customer_credit',$4,$5)",
            [auth.session.companyId, creditDocId, openRow.party_id, openRow.amount, day],
          );
          await client.query(
            `INSERT INTO inv.allocation (company_id, party_id, debit_doc, credit_doc, settlement_doc, amount)
             VALUES ($1,$2,$3,$4,$4,$5)`,
            [auth.session.companyId, openRow.party_id, d.docId, creditDocId, openRow.amount],
          );
          arReversed = true;
        }

        await client.query(
          `UPDATE inv.document
           SET state = 'cancelled',
               snapshot = coalesce(snapshot, '{}'::jsonb) || jsonb_build_object('cancelReason', $3::text, 'cancelledAt', now()::text, 'reversedLegs', $4::int, 'arReversed', $5::boolean),
               version = version + 1
           WHERE company_id = $1 AND id = $2`,
          [auth.session.companyId, d.docId, d.reason, reversedLegs, arReversed],
        );
        await recordAudit(client, auth.session.companyId, auth.session.principalId, cmdId, "doc_cancel", d.docId, d.reason, { from: doc.state, to: "cancelled", reason: d.reason, reversedLegs, arReversed });
        return { documentId: d.docId, number: doc.number, state: "cancelled", reversedLegs, arReversed, rev };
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
