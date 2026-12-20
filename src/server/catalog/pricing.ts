import { z } from "zod";
import { id, name, optionalId, amount, check, one, endpoint, type Context } from "./core";
import { D } from "../ledger";
const side = z.enum(["sales", "purchase"]);
const tier = z.strictObject({ itemId: id, unitId: id, minQty: amount, rate: amount });
const quote = tier.omit({ rate: true }).extend({ side, partyId: optionalId, date: z.iso.date() });
export async function resolvePrice(c: Context, d: z.infer<typeof quote>) {
  const basis = await one(
    c,
    `select u.places,case when i.base_unit_id=$3 then (case when $4='sales' then p.sales_rate else p.purchase_rate end) end fallback from inv.item i join inv.unit u on u.company_id=i.company_id and u.id=$3 left join inv.item_profile p on p.company_id=i.company_id and p.item_id=i.id where i.company_id=$1 and i.id=$2 and i.archived_at is null and (i.base_unit_id=$3 or exists(select from inv.item_unit where company_id=$1 and item_id=$2 and unit_id=$3))`,
    d.itemId,
    d.unitId,
    d.side,
  );
  check(
    D(d.minQty).gt(0) && D(d.minQty).dp() <= basis.places,
    "Enter a positive quantity within unit precision",
  );
  if (d.partyId)
    await one(
      c,
      "select id from inv.party where company_id=$1 and id=$2 and archived_at is null and case when $3='sales' then customer else supplier end",
      d.partyId,
      d.side,
    );
  const result = await c.db.query(
    `select t.id,t.rate,p.name,p.party_id,p.id list_id,t.min_qty from inv.price_list p join inv.price_tier t on t.company_id=p.company_id and t.price_list_id=p.id where p.company_id=$1 and p.side=$2 and (p.party_id=$3 or p.party_id is null) and p.state='published' and p.valid_from<=$4 and (p.valid_to is null or p.valid_to>=$4) and t.item_id=$5 and t.unit_id=$6 and t.min_qty<=$7 order by (p.party_id is not null) desc,t.min_qty desc,t.id limit 1`,
    [c.co, d.side, d.partyId, d.date, d.itemId, d.unitId, d.minQty],
  );
  return result.rows[0] ?? { name: "Item default", rate: basis.fallback };
}
export const prices = endpoint(
  "publish.v1",
  z.strictObject({
    name,
    side,
    partyId: optionalId,
    validFrom: z.iso.date(),
    validTo: z.iso.date().nullish(),
    tiers: z.array(tier).min(1).max(100),
  }),
  async (c, d) => {
    check(!d.validTo || d.validTo >= d.validFrom, "End date precedes start");
    const p = await one(
      c,
      "insert into inv.price_list(company_id,name,side,party_id,valid_from,valid_to,state) values($1,$2,$3,$4,$5,$6,'published') returning id",
      d.name,
      d.side,
      d.partyId,
      d.validFrom,
      d.validTo,
    );
    for (const t of d.tiers) {
      await resolvePrice(c, { ...t, date: d.validFrom, partyId: d.partyId, side: d.side });
      const overlap = await c.db.query(
        `select p.name from inv.price_list p join inv.price_tier t on t.company_id=p.company_id and t.price_list_id=p.id where p.company_id=$1 and p.side=$2 and p.party_id is not distinct from $3 and p.state='published' and daterange(p.valid_from,p.valid_to,'[]') && daterange($4,$5,'[]') and t.item_id=$6 and t.unit_id=$7 and t.min_qty=$8`,
        [c.co, d.side, d.partyId, d.validFrom, d.validTo, t.itemId, t.unitId, t.minQty],
      );
      check(!overlap.rowCount, "Dates and quantity overlap " + overlap.rows[0]?.name);
      await c.db.query(
        "insert into inv.price_tier(company_id,price_list_id,item_id,unit_id,min_qty,rate) values($1,$2,$3,$4,$5,$6)",
        [c.co, p.id, t.itemId, t.unitId, t.minQty, t.rate],
      );
    }
    return { id: p.id };
  },
);
export const snapshot = endpoint("price.snapshot.v1", quote, async (c, d) => ({
  quote: d,
  price: await resolvePrice(c, d),
}));
