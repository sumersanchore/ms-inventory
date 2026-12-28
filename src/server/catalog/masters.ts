import { z } from "zod";
import { id, name, optionalId, amount, check, one, version, endpoint, type Context } from "./core";
import { ensureStockKey, newUuid } from "../ledger";

const link = z
  .url({ protocol: /^https$/ })
  .max(1024)
  .nullish();
export const item = z.strictObject({
  id: id.optional(),
  sku: name,
  name,
  kind: z
    .enum([
      "raw",
      "raw_material",
      "semi-finished",
      "semi_finished",
      "finished",
      "resale",
      "consumable",
      "spare",
      "packaging",
      "scrap",
      "tool",
      "service",
    ])
    .default("raw"),
  tracking: z.enum(["none", "lot", "serial"]).default("none"),
  baseUnitId: id,
  categoryId: optionalId,
  brandId: optionalId,
  barcode: name.nullish(),
  image: link,
  drawing: link,
  description: z.string().max(2000).nullish(),
  hsnSac: z.string().trim().max(20).nullish(),
  taxRate: z
    .string()
    .trim()
    .regex(/^\d{1,3}(\.\d{1,2})?$/)
    .refine((v) => Number(v) >= 0 && Number(v) <= 100, "Tax rate must be between 0 and 100")
    .nullish(),
  purchaseRate: amount.nullish(),
  salesRate: amount.nullish(),
  mrp: amount.nullish(),
  preferredSupplierId: optionalId,
  leadTimeDays: z.number().int().min(0).max(3650).nullish(),
  minOrderQty: amount.nullish(),
  specs: z.record(name, z.string().max(500)).default({}),
  active: z.boolean().default(true),
});
export interface Field {
  label: string;
  data_type: string;
  key_name: string;
  required: boolean;
  allowed_values: string[];
}
export function invalidField(fields: Field[], specs: Record<string, string>) {
  return fields.find((f) => {
    const v = specs[f.key_name]?.trim();
    if (!v) return f.required;
    switch (f.data_type) {
      case "select":
        return !f.allowed_values.includes(v);
      case "number":
        return !amount.safeParse(v).success;
      case "boolean":
        return !["true", "false"].includes(v);
      case "date":
        return !z.iso.date().safeParse(v).success;
      default:
        return false;
    }
  });
}
export async function saveItem(c: Context, d: z.infer<typeof item>, edit = false) {
  const key = d.id ?? newUuid(),
    { db, co } = c;
  const match = (
    await db.query(
      `select i.id,i.sku,i.name,lower(btrim(i.sku))=lower($2) as same from inv.item i where i.company_id=$1 and i.id<>$3 and (lower(btrim(i.sku))=lower($2) or exists(select from inv.barcode b where b.company_id=i.company_id and b.item_id=i.id and lower(btrim(b.code))=lower($4))) order by same desc limit 1`,
      [co, d.sku, key, d.barcode],
    )
  ).rows[0];
  check(
    !match,
    (match?.same ? "SKU" : "Barcode") + " already belongs to " + match?.sku,
    "ITEM_MATCH",
    { match },
  );
  check(d.kind !== "service" || d.tracking === "none", "Services cannot track stock");
  await one(c, "select id from inv.unit where company_id=$1 and id=$2", d.baseUnitId);
  if (!edit)
    check(
      (
        await one(
          c,
          "select (limits->>'skus')::int>(select count(*) from inv.item where company_id=$1 and archived_at is null) allowed from inv.subscription where company_id=$1",
        )
      ).allowed,
      "SKU limit reached",
    );
  check(edit || d.active, "Create active records before archiving");
  if (d.categoryId) {
    await one(
      c,
      "select id from inv.category where company_id=$1 and id=$2 and (archived_at is null or exists(select from inv.item_profile where company_id=$1 and item_id=$3 and category_id=$2))",
      d.categoryId,
      key,
    );
    const bad = invalidField(
      (
        await db.query("select * from inv.attribute_def where company_id=$1 and category_id=$2", [
          co,
          d.categoryId,
        ])
      ).rows,
      d.specs,
    );
    check(!bad, "Review specification " + bad?.label);
  }
  if (d.brandId)
    await one(
      c,
      "select id from inv.brand where company_id=$1 and id=$2 and (archived_at is null or exists(select from inv.item_profile where company_id=$1 and item_id=$3 and brand_id=$2))",
      d.brandId,
      key,
    );
  if (d.preferredSupplierId)
    await one(
      c,
      "select id from inv.party where company_id=$1 and id=$2 and supplier and archived_at is null",
      d.preferredSupplierId,
    );
  const args = [co, key, d.sku, d.name, d.kind, d.baseUnitId, d.tracking, d.specs];
  if (edit) {
    const prev = await one(
      c,
      "select * from inv.item where company_id=$1 and id=$2 for update",
      key,
    );
    version(c, prev.version);
    if (
      prev.tracking !== d.tracking ||
      prev.base_unit_id !== d.baseUnitId ||
      (prev.kind === "service") !== (d.kind === "service")
    ) {
      check(
        !(
          await db.query(
            "select from inv.movement where company_id=$1 and item_id=$2 union all select from inv.item_unit where company_id=$1 and item_id=$2 union all select from inv.item_profile where company_id=$1 and item_id=$2 and variant_group_id is not null",
            [co, key],
          )
        ).rowCount,
        "Posted, converted or grouped items have a fixed basis.",
      );
    }
    if (!d.active)
      check(
        !(
          await db.query(
            "select from inv.item_cost where company_id=$1 and item_id=$2 and owned>0 union all select from inv.doc_line l join inv.document d on d.company_id=l.company_id and d.id=l.doc_id where l.company_id=$1 and l.item_id=$2 and d.state in ('confirmed','partial','draft')",
            [co, key],
          )
        ).rowCount,
        "Clear stock and open obligations first",
      );
    await db.query(
      "update inv.item set sku=$3,name=$4,kind=$5,base_unit_id=$6,tracking=$7,specs=$8,version=version+1,archived_at=case when $9 then null else now() end where company_id=$1 and id=$2",
      [...args, d.active],
    );
    await db.query("delete from inv.barcode where company_id=$1 and item_id=$2 and unit_id=$3", [
      co,
      key,
      prev.base_unit_id,
    ]);
  } else
    await db.query(
      "insert into inv.item(company_id,id,sku,name,kind,base_unit_id,tracking,specs) values($1,$2,$3,$4,$5,$6,$7,$8)",
      args,
    );
  const hasDesc = d.description !== undefined;
  const hasHsn = d.hsnSac !== undefined;
  const hasTax = d.taxRate !== undefined;
  const hasPurchase = d.purchaseRate !== undefined;
  const hasSales = d.salesRate !== undefined;
  const hasMrp = d.mrp !== undefined;
  const hasSup = d.preferredSupplierId !== undefined;
  const hasLead = d.leadTimeDays !== undefined;
  const hasMoq = d.minOrderQty !== undefined;
  await db.query(
    `insert into inv.item_profile(
       company_id,item_id,category_id,brand_id,dimensions,
       description,hsn_sac,tax_rate,purchase_rate,sales_rate,mrp,
       preferred_supplier_id,lead_time_days,min_order_qty
     ) values($1,$2,$3,$4,$5,$6,$7,coalesce($8::numeric,18),$9::numeric,$10::numeric,$11::numeric,$12,$13::int,$14::numeric)
     on conflict(company_id,item_id) do update set
       category_id=$3,
       brand_id=$4,
       dimensions=inv.item_profile.dimensions||$5,
       description=case when $15 then $6 else inv.item_profile.description end,
       hsn_sac=case when $16 then $7 else inv.item_profile.hsn_sac end,
       tax_rate=case when $17 then coalesce($8::numeric,inv.item_profile.tax_rate) else inv.item_profile.tax_rate end,
       purchase_rate=case when $18 then $9::numeric else inv.item_profile.purchase_rate end,
       sales_rate=case when $19 then $10::numeric else inv.item_profile.sales_rate end,
       mrp=case when $20 then $11::numeric else inv.item_profile.mrp end,
       preferred_supplier_id=case when $21 then $12 else inv.item_profile.preferred_supplier_id end,
       lead_time_days=case when $22 then $13::int else inv.item_profile.lead_time_days end,
       min_order_qty=case when $23 then $14::numeric else inv.item_profile.min_order_qty end,
       version=inv.item_profile.version+1`,
    [
      co,
      key,
      d.categoryId,
      d.brandId,
      { image: d.image ?? null, drawing: d.drawing ?? null },
      d.description ?? null,
      d.hsnSac ?? null,
      d.taxRate ?? null,
      d.purchaseRate ?? null,
      d.salesRate ?? null,
      d.mrp ?? null,
      d.preferredSupplierId ?? null,
      d.leadTimeDays ?? null,
      d.minOrderQty ?? null,
      hasDesc,
      hasHsn,
      hasTax,
      hasPurchase,
      hasSales,
      hasMrp,
      hasSup,
      hasLead,
      hasMoq,
    ],
  );
  if (d.barcode)
    await db.query("insert into inv.barcode(company_id,code,item_id,unit_id) values($1,$2,$3,$4)", [
      co,
      d.barcode,
      key,
      d.baseUnitId,
    ]);
  if (d.kind !== "service") {
    await db.query(
      "insert into inv.item_cost(company_id,item_id) values($1,$2) on conflict do nothing",
      [co, key],
    );
    if (d.tracking === "none") await ensureStockKey(db, co, key, "none");
  }
  return { id: key, number: d.sku };
}
const address = z.strictObject({
  kind: z.enum(["billing", "shipping"]),
  line1: name,
  city: name,
  stateCode: name,
  pinCode: z.string().regex(/^\d{6}$/),
});
export const party = z.strictObject({
  id: id.optional(),
  name,
  code: name.nullish(),
  customer: z.boolean(),
  supplier: z.boolean(),
  gstStatus: z.enum(["registered", "unregistered", "exempt"]).default("unregistered"),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/)
    .nullish(),
  email: z.email().nullish(),
  phone: z
    .string()
    .regex(/^[+0-9 ()-]{7,22}$/)
    .nullish(),
  creditDays: z.number().int().min(0).max(3650).nullish(),
  creditLimit: z
    .string()
    .regex(/^\d{1,15}(\.\d{1,2})?$/)
    .nullish(),
  addresses: z.array(address).max(2).default([]),
});
export async function saveParty(c: Context, d: z.infer<typeof party>, edit = false) {
  const key = d.id ?? newUuid(),
    { db, co } = c;
  check(d.customer || d.supplier, "Choose at least one role");
  check((d.gstStatus === "registered") === !!d.gstin, "Registered parties require a GSTIN");
  const match = (
    await db.query(
      "select id,name from inv.party where company_id=$1 and id<>$2 and (upper(btrim(gstin))=$3 or lower(code)=lower($4)) limit 1",
      [co, key, d.gstin, d.code],
    )
  ).rows[0];
  check(!match, "GSTIN or code already belongs to " + match?.name, "PARTY_MATCH", { match });
  const args = [
    co,
    key,
    d.name,
    d.customer,
    d.supplier,
    d.gstin,
    d.gstStatus,
    d.phone,
    d.email,
    d.creditDays,
    d.creditLimit,
    d.code,
  ];
  if (edit) {
    version(
      c,
      (await one(c, "select version from inv.party where company_id=$1 and id=$2 for update", key))
        .version,
    );
    check(
      !(
        await db.query(
          "select from inv.open_amount where company_id=$1 and party_id=$2 and ((side='AR' and not $3) or (side='AP' and not $4))",
          [co, key, d.customer, d.supplier],
        )
      ).rowCount,
      "Retain roles with outstanding documents",
    );
    await db.query(
      "update inv.party set name=$3,customer=$4,supplier=$5,gstin=$6,gst_status=$7,phone=$8,email=$9,credit_days=$10,credit_limit=$11,code=$12,version=version+1 where company_id=$1 and id=$2",
      args,
    );
    await db.query("delete from inv.party_address where company_id=$1 and party_id=$2", [co, key]);
  } else
    await db.query(
      "insert into inv.party(company_id,id,name,customer,supplier,gstin,gst_status,phone,email,credit_days,credit_limit,code) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)",
      args,
    );
  for (const a of d.addresses)
    await db.query(
      "insert into inv.party_address(company_id,party_id,kind,line1,city,state_code,pin_code,is_default) values($1,$2,$3,$4,$5,$6,$7,true)",
      [co, key, a.kind, a.line1, a.city, a.stateCode, a.pinCode],
    );
  return { id: key, number: d.name };
}
export const employee = z.strictObject({
  id: id.optional(),
  code: name,
  name,
  department: name,
  phone: party.shape.phone,
  active: z.boolean().default(true),
});
export async function saveEmployee(c: Context, d: z.infer<typeof employee>) {
  const key = d.id ?? newUuid();
  const args = [c.co, key, d.code, d.name, d.department, d.phone, d.active];
  if (c.version) {
    version(
      c,
      (
        await one(
          c,
          "select version from inv.employee where company_id=$1 and id=$2 for update",
          key,
        )
      ).version,
    );
    if (!d.active)
      check(
        !(
          await c.db.query(
            "select from inv.checkout where company_id=$1 and employee_id=$2 and return_doc is null union all select from inv.balance b join inv.location l on (l.company_id,l.id)=(b.company_id,b.location_id) where l.company_id=$1 and l.employee_id=$2 and b.qty>0",
            [c.co, key],
          )
        ).rowCount,
        "Return all tools and materials first",
      );
    await c.db.query(
      "update inv.employee set code=$3,name=$4,department=$5,phone=$6,inactive_at=case when $7 then null else now() end,version=version+1 where company_id=$1 and id=$2",
      args,
    );
  } else
    await c.db.query(
      "insert into inv.employee(company_id,id,code,name,department,phone,inactive_at) values($1,$2,$3,$4,$5,$6,case when $7 then null else now() end)",
      args,
    );
  return { id: key };
}
export const items = endpoint("catalog.item.v1", item, (c, d) => saveItem(c, d, !!c.version));
export const parties = endpoint("catalog.party.v1", party, (c, d) => saveParty(c, d, !!c.version));
export const employees = endpoint("catalog.employee.v1", employee, saveEmployee);
