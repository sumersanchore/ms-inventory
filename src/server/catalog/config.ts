import { z } from "zod";
import { D, hashPayload, newUuid } from "../ledger";
import { item, invalidField, saveItem } from "./masters";
import { id, name, amount, optionalId, version, one, check, endpoint, type Context } from "./core";
async function bump(c: Context, key: string) {
  const i = await one(
    c,
    "update inv.item set version=version+1 where company_id=$1 and id=$2 and archived_at is null returning *,version-1 as previous",
    key,
  );
  version(c, i.previous);
  return i;
}
export const rates = endpoint(
  "rates.v1",
  z.strictObject({
    itemId: id,
    purchaseRate: amount.nullish(),
    salesRate: amount.nullish(),
    supplierId: optionalId,
    taxCode: name.nullish(),
    hsnSac: name.nullish(),
    leadDays: z.number().int().min(0).max(3650).nullish(),
    rules: z
      .array(z.strictObject({ warehouseId: id, trigger: amount, target: amount, safety: amount }))
      .max(200),
  }),
  async (c, d) => {
    const i = await bump(c, d.itemId);
    if (d.supplierId)
      await one(
        c,
        "select id from inv.party where company_id=$1 and id=$2 and supplier and archived_at is null",
        d.supplierId,
      );
    await c.db.query(
      `insert into inv.item_profile(company_id,item_id,purchase_rate,sales_rate,preferred_supplier_id,tax_code,hsn_sac,lead_time_days) values($1,$2,$3,$4,$5,$6,$7,$8) on conflict(company_id,item_id) do update set purchase_rate=$3,sales_rate=$4,preferred_supplier_id=$5,tax_code=$6,hsn_sac=$7,lead_time_days=$8,version=inv.item_profile.version+1`,
      [c.co, i.id, d.purchaseRate, d.salesRate, d.supplierId, d.taxCode, d.hsnSac, d.leadDays],
    );
    for (const r of d.rules) {
      check(
        i.kind !== "service" && D(r.target).gt(r.trigger) && D(r.target).gte(r.safety),
        "Target must exceed trigger and cover safety stock",
      );
      await one(
        c,
        "select id from inv.warehouse where company_id=$1 and id=$2 and archived_at is null",
        r.warehouseId,
      );
      await c.db.query(
        `insert into inv.reorder_rule(company_id,item_id,warehouse_id,reorder_level,target_level,safety_stock,preferred_supplier_id) values($1,$2,$3,$4,$5,$6,$7) on conflict(company_id,item_id,warehouse_id) do update set reorder_level=$4,target_level=$5,safety_stock=$6,preferred_supplier_id=$7,version=inv.reorder_rule.version+1`,
        [c.co, i.id, r.warehouseId, r.trigger, r.target, r.safety, d.supplierId],
      );
    }
    return { id: i.id, version: i.version };
  },
);
export const variants = endpoint(
  "variants.v1",
  z.strictObject({
    name,
    baseUnitId: id,
    rows: z
      .array(z.strictObject({ sku: name, attributes: z.record(name, name) }))
      .min(1)
      .max(100),
  }),
  async (c, d) => {
    const key = newUuid(),
      axes = Object.keys(d.rows[0]!.attributes).sort();
    check(axes.length > 0, "Choose at least one attribute");
    await c.db.query(
      "insert into inv.variant_group(company_id,id,name,base_unit_id,axes) values($1,$2,$3,$4,$5)",
      [c.co, key, d.name, d.baseUnitId, JSON.stringify(axes)],
    );
    const changes = [];
    for (const r of d.rows) {
      check(
        JSON.stringify(Object.keys(r.attributes).sort()) === JSON.stringify(axes),
        "All combinations must share axes",
      );
      const signature = hashPayload(
        "variant",
        axes.map((k) => [k.toLowerCase(), r.attributes[k]!.toLowerCase()]),
      );
      const value = await saveItem(
        c,
        item.parse({
          sku: r.sku,
          name: d.name + " " + axes.map((k) => r.attributes[k]).join(" / "),
          baseUnitId: d.baseUnitId,
          specs: r.attributes,
          kind: "finished",
        }),
      );
      await c.db.query(
        "update inv.item_profile set variant_group_id=$3,variant_signature=$4 where company_id=$1 and item_id=$2",
        [c.co, value.id, key, signature],
      );
      changes.push({ type: "item", id: value.id });
    }
    return { id: key, count: changes.length, changes };
  },
);
export const nodes = endpoint(
  "node.v1",
  z.strictObject({
    id,
    name,
    kind: z.enum(["category", "brand"]),
    parentId: optionalId,
    active: z.boolean(),
  }),
  async (c, d) => {
    const table = d.kind === "category" ? "inv.category" : "inv.brand";
    if (d.parentId) {
      check(d.kind === "category", "Only categories have parents");
      const path = await one(
        c,
        `with recursive chain as (select id,parent_id from inv.category where company_id=$1 and id=$2 and archived_at is null union select p.id,p.parent_id from inv.category p join chain on p.id=chain.parent_id where p.company_id=$1) select count(*)::int n,bool_or(id=$3) cycle from chain`,
        d.parentId,
        d.id,
      );
      check(path.n && !path.cycle, "Choose an active parent outside this branch");
    }
    if (!d.active && d.kind === "category")
      check(
        !(
          await c.db.query(
            "select from inv.category where company_id=$1 and parent_id=$2 and archived_at is null",
            [c.co, d.id],
          )
        ).rowCount,
        "Move or archive children first",
      );
    if (c.version)
      version(
        c,
        (
          await one(
            c,
            "update " +
              table +
              " set name=$3,archived_at=case when $4 then null else now() end,version=version+1 where company_id=$1 and id=$2 returning version-1 v",
            d.id,
            d.name,
            d.active,
          )
        ).v,
      );
    else
      await c.db.query(
        "insert into " +
          table +
          "(company_id,id,name,archived_at) values($1,$2,$3,case when $4 then null else now() end)",
        [c.co, d.id, d.name, d.active],
      );
    if (d.kind === "category")
      await c.db.query("update inv.category set parent_id=$3 where company_id=$1 and id=$2", [
        c.co,
        d.id,
        d.parentId,
      ]);
    return {
      id: d.id,
      dependencies: (
        await one(
          c,
          "select count(*) n from inv.item_profile where company_id=$1 and " +
            (d.kind === "category" ? "category_id" : "brand_id") +
            "=$2",
          d.id,
        )
      ).n,
    };
  },
);
export const fields = endpoint(
  "fields.v1",
  z.strictObject({
    categoryId: id,
    fields: z
      .array(
        z.strictObject({
          key_name: z.string().regex(/^[a-z][a-z0-9_]{0,49}$/),
          label: name,
          data_type: z.enum(["text", "select", "date", "boolean", "number"]),
          unit_hint: name.nullish(),
          allowed_values: z.array(name).max(100),
          required: z.boolean(),
        }),
      )
      .max(50),
  }),
  async (c, d) => {
    const key = d.categoryId;
    version(
      c,
      (
        await one(
          c,
          "update inv.category set version=version+1 where company_id=$1 and id=$2 and archived_at is null returning version-1 v",
          key,
        )
      ).v,
    );
    const existing = await c.db.query(
      "select sku,specs from inv.item i join inv.item_profile p on (p.company_id,p.item_id)=(i.company_id,i.id) where i.company_id=$1 and p.category_id=$2",
      [c.co, key],
    );
    const invalid = existing.rows.filter((i) => invalidField(d.fields, i.specs)).map((i) => i.sku);
    check(
      !invalid.length,
      "Update these SKUs first — " + invalid.slice(0, 10).join(", "),
      "INVALID_SPECS",
      { invalid },
    );
    check(
      new Set(d.fields.map((f) => f.key_name)).size === d.fields.length,
      "Field names must be unique",
    );
    await c.db.query(
      "delete from inv.attribute_def where company_id=$1 and category_id=$2 and not(key_name=any($3::text[]))",
      [c.co, key, d.fields.map((f) => f.key_name)],
    );
    for (const [pos, f] of d.fields.entries()) {
      check(f.data_type !== "select" || f.allowed_values.length, "Supply select options");
      await c.db.query(
        `insert into inv.attribute_def(company_id,category_id,key_name,label,data_type,unit_hint,allowed_values,required,sort_order) values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(company_id,category_id,key_name) do update set label=$4,data_type=$5,unit_hint=$6,allowed_values=$7,required=$8,sort_order=$9,version=inv.attribute_def.version+1`,
        [
          c.co,
          key,
          f.key_name,
          f.label,
          f.data_type,
          f.unit_hint,
          JSON.stringify(f.allowed_values),
          f.required,
          pos,
        ],
      );
    }
    return { id: key };
  },
);
export const units = endpoint(
  "unit.v1",
  z.strictObject({ name, symbol: name, places: z.number().int().min(0).max(6) }),
  async (c, d) => ({
    id: (
      await one(
        c,
        "insert into inv.unit(company_id,display_name,symbol,places) values($1,$2,$3,$4) returning id",
        d.name,
        d.symbol,
        d.places,
      )
    ).id,
  }),
);
export const conversions = endpoint(
  "conversion.v1",
  z.strictObject({ itemId: id, unitId: id, measured: z.boolean(), factor: amount.nullish() }),
  async (c, d) => {
    const i = await bump(c, d.itemId);
    check(
      i.kind !== "service" && i.base_unit_id !== d.unitId,
      "Only direct alternate to base conversions are allowed",
    );
    check(
      d.measured ? d.factor == null : D(d.factor).gt(0),
      "Choose actual weight or a positive fixed factor",
    );
    check(
      i.tracking !== "serial" || (!d.measured && D(d.factor).isInteger()),
      "Serial conversions require whole units",
    );
    await c.db.query(
      "insert into inv.item_unit(company_id,item_id,unit_id,measured,factor) values($1,$2,$3,$4,$5) on conflict(company_id,item_id,unit_id) do update set measured=$4,factor=$5",
      [c.co, i.id, d.unitId, d.measured, d.factor],
    );
    return { id: i.id, version: i.version };
  },
);
