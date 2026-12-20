import { z } from "zod";
import { id, amount, name, one, check, endpoint, type Context } from "./core";
import {
  applyMovementLeg,
  ensureStockKey,
  newUuid,
  nextDocNumber,
  D,
  q6,
  m2,
  hashPayload,
} from "../ledger";

const stock = z.strictObject({
  kind: z.literal("stock"),
  itemId: id,
  locationId: id,
  unitId: id,
  qty: amount,
  actual: amount.optional(),
  unitCost: amount,
  trackingCode: name.optional(),
  expiresOn: z.iso.date().optional(),
});
const due = z.strictObject({ kind: z.enum(["AR", "AP"]), partyId: id, amount: amount });
export const openingLine = z.discriminatedUnion("kind", [stock, due]);
type Line = z.infer<typeof openingLine>;
export async function evaluate(c: Context, line: Line) {
  if (line.kind !== "stock") {
    const party = await one(
      c,
      "select name from inv.party where company_id=$1 and id=$2 and archived_at is null and case when $3='AR' then customer else supplier end",
      line.partyId,
      line.kind,
    );
    check(
      D(line.amount).gt(0) && D(line.amount).dp() <= 2,
      "Unpaid amount must be positive to the paise",
    );
    return { ...line, party: party.name as string, value: m2(line.amount) };
  }
  const i = await one(
    c,
    `select i.sku,i.tracking,i.version,u.places,u.symbol,a.symbol entered_unit,a.places entered_places,
case when i.base_unit_id=a.id then 1 else x.factor end factor,x.measured,w.code warehouse,l.code location
from inv.item i join inv.unit u on (u.company_id,u.id)=(i.company_id,i.base_unit_id)
join inv.unit a on a.company_id=i.company_id and a.id=$3
left join inv.item_unit x on (x.company_id,x.item_id,x.unit_id)=(i.company_id,i.id,a.id)
join inv.location l on l.company_id=i.company_id and l.id=$4 and l.bucket='sellable' and l.archived_at is null and l.frozen_by_count_id is null
join inv.warehouse w on (w.company_id,w.id)=(l.company_id,l.warehouse_id) and w.archived_at is null
where i.company_id=$1 and i.id=$2 and i.archived_at is null and i.kind<>'service' and (i.base_unit_id=a.id or x.item_id is not null)`,
    line.itemId,
    line.unitId,
    line.locationId,
  );
  check(
    D(line.qty).gt(0) && D(line.qty).dp() <= i.entered_places,
    "Check entered unit precision and quantity",
  );
  check(
    Boolean(i.measured) === (line.actual !== undefined),
    "Supply actual base weight only for measured units",
  );
  const qty = i.measured ? D(line.actual) : D(line.qty).mul(i.factor);
  check(qty.gt(0) && qty.dp() <= i.places, "Check base quantity precision");
  check((i.tracking !== "none") === !!line.trackingCode, "Provide a code only for tracked stock");
  check(!line.expiresOn || i.tracking === "lot", "Only lots accept expiry dates");
  if (i.tracking === "serial")
    check(qty.eq(1) && D(line.qty).isInteger(), "Enter exactly one whole serial per row");
  const existing = (
    await c.db.query(
      `select k.blocked,k.expires_on::text,exists(select from inv.balance b where b.company_id=k.company_id and b.key_id=k.id and b.qty>0) owned from inv.stock_key k where k.company_id=$1 and k.item_id=$2 and k.code=$3`,
      [c.co, line.itemId, line.trackingCode ?? ""],
    )
  ).rows[0];
  check(
    !existing ||
      (!existing.blocked &&
        !(existing.owned && i.tracking === "serial") &&
        (!line.expiresOn || line.expiresOn === existing.expires_on)),
    "Resolve blocked key, serial ownership or conflicting expiry",
  );
  return {
    ...line,
    sku: String(i.sku),
    version: String(i.version),
    warehouse: String(i.warehouse),
    location: String(i.location),
    enteredUnit: String(i.entered_unit),
    unit: String(i.symbol),
    tracking: i.tracking as "serial" | "lot" | "none",
    factor: i.factor as string | null,
    baseQty: q6(qty),
    value: q6(qty.mul(line.unitCost)),
  };
}
type Review = Awaited<ReturnType<typeof evaluate>>;
export function totals(rows: Review[]) {
  const grouped = new Map<string, { label: string; qty: string; value: string }>();
  for (const row of rows) {
    const label =
      row.kind === "stock"
        ? row.warehouse + " · " + row.unit
        : row.kind + " · " + row.party + " · " + row.partyId;
    const entry = grouped.get(label) ?? { label, qty: "0", value: "0" };
    if (row.kind === "stock") entry.qty = q6(D(entry.qty).plus(row.baseQty));
    entry.value = q6(D(entry.value).plus(row.value));
    grouped.set(label, entry);
  }
  return [...grouped.values()];
}
export async function postOpening(
  c: Context,
  rows: Review[],
  day: string,
  sources: { key: string; batch?: string; row?: number }[],
) {
  const { db, co } = c;
  const documents = [];
  const changes = [];
  const rev = (await one(c, "select (head+1)::text rev from inv.stream where company_id=$1")).rev;
  for (const [index, r] of rows.entries()) {
    const src = sources[index]!;
    const doc = newUuid(),
      number = await nextDocNumber(db, co, "opening", day);
    await db.query(
      "insert into inv.document(company_id,id,kind,state,number,business_date,party_id,posted_at,snapshot) values($1,$2,'opening','posted',$3,$4,$5,now(),$6)",
      [co, doc, number, day, r.kind === "stock" ? null : r.partyId, r],
    );
    await db.query(
      "insert into inv.opening_source(company_id,source_key,document_id,batch_id,row_no) values($1,$2,$3,$4,$5)",
      [co, src.key, doc, src.batch, src.row],
    );
    changes.push({ type: "document", id: doc });
    if (r.kind === "stock") {
      const key = await ensureStockKey(db, co, r.itemId, r.tracking, r.trackingCode, r.expiresOn);
      if (r.tracking === "serial")
        check(
          !(
            await db.query("select from inv.balance where company_id=$1 and key_id=$2 and qty>0", [
              co,
              key.id,
            ])
          ).rowCount,
          "Serial already owned",
        );
      const line = newUuid();
      await db.query(
        "insert into inv.doc_line(company_id,id,doc_id,pos,item_id,unit_id,entered,base_qty,factor,rate,detail) values($1,$2,$3,1,$4,$5,$6,$7,$8,$9,$10)",
        [co, line, doc, r.itemId, r.unitId, r.qty, r.baseQty, r.factor, r.unitCost, r],
      );
      const move = await applyMovementLeg(db, co, rev, index + 1, {
        lineId: line,
        itemId: r.itemId,
        keyId: key.id,
        locationId: r.locationId,
        deltaQty: r.baseQty,
        unitCost: r.unitCost,
        affectsOwnedCost: true,
      });
      check(D(move.valueDelta).eq(r.value), "Stock value changed");
      documents.push({ id: doc, number, onHand: move.onHand, keyId: key.id });
      changes.push({ type: "stock", itemId: r.itemId, locationId: r.locationId, keyId: key.id });
    } else {
      await db.query(
        "insert into inv.open_amount(company_id,doc_id,party_id,side,amount,due_on) values($1,$2,$3,$4,$5,$6)",
        [co, doc, r.partyId, r.kind, r.value, day],
      );
      documents.push({ id: doc, number });
    }
  }
  const ids = documents.map((d) => d.id);
  return {
    documents,
    changes,
    totals: totals(rows),
    afterReceipt: async (actual: string) => {
      check(actual === rev, "Opening revision changed");
      await db.query(
        "update inv.document set source_cmd=$2 where company_id=$1 and id=any($3::uuid[])",
        [co, c.key, ids],
      );
    },
  };
}
export async function cutover(c: Context, day: string) {
  check(
    day <= c.day &&
      (
        await one(
          c,
          "select lock_through is null or lock_through<$2 as allowed from inv.company where id=$1",
          day,
        )
      ).allowed,
    "Use an open cutover date on or before today",
  );
}
export const openings = endpoint(
  "opening.v1",
  z.strictObject({
    businessDate: z.iso.date(),
    sourceId: id,
    lines: z.array(openingLine).min(1).max(100),
    review: name.optional(),
    reconciled: z.boolean().default(false),
  }),
  async (c, d) => {
    await cutover(c, d.businessDate);
    const rows = [];
    for (const l of d.lines) rows.push(await evaluate(c, l));
    const review = hashPayload("review", [d.businessDate, d.sourceId, rows]);
    if (!d.review) return { review, rows, totals: totals(rows) };
    check(d.review === review && d.reconciled, "Refresh the preview and reconcile all totals");
    return postOpening(
      c,
      rows,
      d.businessDate,
      rows.map((_, i) => ({ key: d.sourceId + "/" + i })),
    );
  },
);
export const reverse = endpoint(
  "opening.reverse.v1",
  z.strictObject({ documentId: id, reason: name }),
  async (c, d) => {
    const { db, co } = c;
    await cutover(c, c.day);
    const old = await one(
      c,
      "select * from inv.document where company_id=$1 and id=$2 and kind='opening' and state='posted' for update",
      d.documentId,
    );
    const doc = newUuid(),
      num = await nextDocNumber(db, co, "opening", c.day);
    await db.query(
      "insert into inv.document(company_id,id,kind,state,number,business_date,party_id,posted_at,snapshot,reverses_id) values($1,$2,'opening_reversal','posted',$3,$4,$5,now(),$6,$7)",
      [co, doc, num, c.day, old.party_id, d, old.id],
    );
    if (old.party_id) {
      check(
        !(
          await db.query(
            "select from inv.allocation where company_id=$1 and $2 in(debit_doc,credit_doc)",
            [co, old.id],
          )
        ).rowCount,
        "Reverse allocations first",
      );
      await db.query(
        "insert into inv.open_amount(company_id,doc_id,party_id,side,amount) select company_id,$3,party_id,case when side='AR' then 'customer_credit' else 'supplier_credit' end,amount from inv.open_amount where company_id=$1 and doc_id=$2",
        [co, old.id, doc],
      );
      await db.query(
        "insert into inv.allocation(company_id,party_id,debit_doc,credit_doc,settlement_doc,amount) select company_id,party_id,doc_id,$3,$3,amount from inv.open_amount where company_id=$1 and doc_id=$2",
        [co, old.id, doc],
      );
    } else {
      const m = await one(
        c,
        "select m.* from inv.movement m join inv.doc_line l on (l.company_id,l.id)=(m.company_id,m.line_id) where m.company_id=$1 and l.doc_id=$2",
        old.id,
      );
      check(
        !(
          await db.query(
            "select from inv.movement where company_id=$1 and item_id=$2 and (rev,leg)>($3,$4) and delta<0",
            [co, m.item_id, m.rev, m.leg],
          )
        ).rowCount,
        "Review dependent issues before reversing",
      );
      const line = newUuid();
      await db.query(
        "insert into inv.doc_line(company_id,id,doc_id,pos,item_id,unit_id,entered,base_qty,factor,rate,detail) select company_id,$3,$4,1,item_id,unit_id,entered,base_qty,factor,rate,detail from inv.doc_line where company_id=$1 and id=$2",
        [co, m.line_id, line, doc],
      );
      await applyMovementLeg(
        db,
        co,
        (await one(c, "select (head+1)::text rev from inv.stream where company_id=$1")).rev,
        1,
        {
          lineId: line,
          itemId: m.item_id,
          keyId: m.key_id,
          locationId: m.location_id,
          deltaQty: q6(D(m.delta).neg()),
          explicitValueDelta: q6(D(m.value_delta).neg()),
          affectsOwnedCost: true,
        },
      );
    }
    await db.query(
      "update inv.document set state='reversed',version=version+1 where company_id=$1 and id=$2",
      [co, old.id],
    );
    return {
      id: doc,
      number: num,
      afterReceipt: () =>
        db.query("update inv.document set source_cmd=$3 where company_id=$1 and id=$2", [
          co,
          doc,
          c.key,
        ]),
    };
  },
);
