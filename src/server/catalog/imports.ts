import { z } from "zod";
import { createHash } from "node:crypto";
import { parse } from "csv-parse/sync";
import readWorkbook from "read-excel-file/node";
import { hashPayload, newUuid } from "../ledger";
import { AppError } from "../api";
import { item, party, employee, saveItem, saveParty, saveEmployee } from "./masters";
import { openingLine, evaluate, postOpening, totals, cutover } from "./opening";
import { name, id, one, check, endpoint, type Context } from "./core";

const source = z.strictObject({
  fileName: name,
  file: z
    .string()
    .min(1)
    .max(1400000)
    .regex(/^[a-zA-Z0-9+/]+=*$/),
});
const stage = source.extend({
  action: z.literal("validate"),
  importKey: name,
  entity: z.enum(["items", "parties", "employees", "openings"]),
  sheet: name,
  mapping: z.record(name, name),
  policy: z.enum(["reject", "skip", "update"]),
  businessDate: z.iso.date(),
});
const confirm = z.strictObject({
  action: z.literal("confirm"),
  batchId: id,
  digest: name,
  mappingHash: name,
  excluded: z.array(z.number().int().positive()).max(500),
  reconciled: z.boolean(),
});
type Row = Record<string, string>;
async function spreadsheet(d: z.infer<typeof source>) {
  const bytes = Buffer.from(d.file, "base64");
  const digest = createHash("sha256").update(bytes).digest("hex");
  try {
    const sheets = /\.xlsx$/i.test(d.fileName)
      ? await readWorkbook(bytes, { parseNumber: (s) => s })
      : [
          {
            sheet: "CSV",
            data: parse(bytes, {
              bom: true,
              skip_empty_lines: true,
              max_record_size: 16000,
              relax_column_count: true,
            }) as string[][],
          },
        ];
    return {
      digest,
      sheets: sheets.map((s) => ({
        sheet: s.sheet,
        data: s.data.map((row) => row.map((v) => String(v ?? "").trim())),
      })),
    };
  } catch {
    throw new AppError("BAD_FILE", "Use a valid UTF-8 CSV or XLSX workbook.");
  }
}
async function reference(
  c: Context,
  table: "unit" | "item" | "location" | "party",
  key: string | undefined,
) {
  const column = { unit: "symbol", item: "sku", location: "code", party: "code" }[table];
  const found = await c.db.query(
    "select id from inv." +
      table +
      " where company_id=$1 and lower(btrim(" +
      column +
      "))=lower($2)",
    [c.co, key],
  );
  check(found.rowCount === 1, "Check " + table + " — choose a unique existing " + column);
  return found.rows[0].id as string;
}
async function apply(c: Context, entity: string, r: Row, policy: string, expected?: string) {
  if (entity === "openings") {
    const data =
      r.kind === "AR" || r.kind === "AP"
        ? { kind: r.kind, partyId: await reference(c, "party", r.party), amount: r.amount }
        : {
            kind: r.kind || "stock",
            itemId: await reference(c, "item", r.sku),
            locationId: await reference(c, "location", r.location),
            unitId: await reference(c, "unit", r.unit),
            qty: r.qty,
            actual: r.actual || undefined,
            unitCost: r.unitCost,
            trackingCode: r.trackingCode || undefined,
            expiresOn: r.expiresOn || undefined,
          };
    const review = await evaluate(c, openingLine.parse(data));
    const fingerprint = hashPayload("basis", review);
    check(!expected || expected === fingerprint, "Opening changed. Validate again.");
    return { review, fingerprint };
  }
  const table = entity === "items" ? "item" : entity === "parties" ? "party" : "employee";
  const column = table === "item" ? "sku" : "code";
  check(r[column], "Supply " + column);
  const matches = await c.db.query(
    "select * from inv." +
      table +
      " where company_id=$1 and lower(btrim(" +
      column +
      "))=lower($2)",
    [c.co, r[column]],
  );
  const prior = matches.rows[0];
  const fingerprint = prior ? prior.id + "/" + prior.version : "new";
  check(
    matches.rows.length <= 1 && (!expected || expected === fingerprint),
    "Master changed. Validate again.",
  );
  if (prior && policy === "skip") return { fingerprint, skipped: true, id: prior.id };
  check(!prior || policy === "update", "Duplicate " + column + " — select skip or update");
  const ctx = { ...c, version: prior?.version ?? null };
  const value = { id: prior?.id, name: r.name };
  if (table === "item") {
    const p = prior
      ? (
          await c.db.query(
            "select p.*,(select code from inv.barcode where company_id=$1 and item_id=$2 and unit_id=$3 limit 1) barcode from inv.item_profile p where company_id=$1 and item_id=$2",
            [c.co, prior.id, prior.base_unit_id],
          )
        ).rows[0]
      : null;
    return {
      fingerprint,
      ...(await saveItem(
        ctx,
        item.parse({
          ...value,
          sku: r.sku,
          kind: r.kind || prior?.kind,
          tracking: r.tracking || prior?.tracking,
          barcode: r.barcode || p?.barcode,
          baseUnitId: await reference(c, "unit", r.unit),
          categoryId: p?.category_id,
          brandId: p?.brand_id,
          specs: prior?.specs,
          image: p?.dimensions.image,
          drawing: p?.dimensions.drawing,
          active: !prior?.archived_at,
        }),
        !!prior,
      )),
    };
  }
  if (table === "employee")
    return {
      fingerprint,
      ...(await saveEmployee(
        ctx,
        employee.parse({
          ...value,
          code: r.code,
          department: r.department,
          phone: r.phone || prior?.phone,
          active: !prior?.inactive_at,
        }),
      )),
    };
  const addresses = prior
    ? (
        await c.db.query(
          `select kind,line1,city,state_code as "stateCode",pin_code as "pinCode" from inv.party_address where company_id=$1 and party_id=$2`,
          [c.co, prior.id],
        )
      ).rows
    : [];
  const role = z.enum(["customer", "supplier", "both"]).parse(r.role);
  const gstin = r.gstin || prior?.gstin;
  return {
    fingerprint,
    ...(await saveParty(
      ctx,
      party.parse({
        ...value,
        code: r.code,
        customer: role !== "supplier",
        supplier: role !== "customer",
        gstin,
        gstStatus: gstin ? "registered" : prior?.gst_status,
        phone: r.phone || prior?.phone,
        email: r.email || prior?.email,
        creditDays: prior?.credit_days,
        creditLimit: prior?.credit_limit,
        addresses,
      }),
      !!prior,
    )),
  };
}
export const imports = endpoint(
  "import.v1",
  z.discriminatedUnion("action", [source.extend({ action: z.literal("inspect") }), stage, confirm]),
  async (c, d) => {
    const { co, db } = c;
    if (d.action !== "confirm") {
      const { sheets, digest } = await spreadsheet(d);
      if (d.action === "inspect")
        return {
          digest,
          sheets: sheets.map((s) => ({
            sheet: s.sheet,
            headers: s.data[0],
            sample: s.data.slice(1, 4),
          })),
        };
      const selected = sheets.find((s) => s.sheet === d.sheet);
      check(
        selected && selected.data.length > 1 && selected.data.length <= 501,
        "Choose a sheet with 1–500 rows",
      );
      const [headers, ...lines] = selected.data;
      check(
        headers &&
          headers.every(Boolean) &&
          new Set(headers).size === headers.length &&
          Object.values(d.mapping).every((v) => headers.includes(v)),
        "Check column mapping and unique headers",
      );
      if (d.entity === "openings") {
        await cutover(c, d.businessDate);
        check(d.policy === "reject", "Stock cannot be updated or skipped automatically");
      }
      const mapping = {
        columns: d.mapping,
        sheet: d.sheet,
        date: d.businessDate,
        policy: d.policy,
        entity: d.entity,
      };
      const mappingHash = hashPayload("mapping.v1", mapping);
      const old = (
        await db.query(
          "select * from inv.import_batch where company_id=$1 and idempotency_key=$2",
          [co, d.importKey],
        )
      ).rows[0];
      if (old) {
        check(
          old.file_digest === digest && old.mapping_hash === mappingHash,
          "Import key already used for a different review",
        );
        return old.receipt;
      }
      const batchId = newUuid();
      const serials = new Set<string>();
      const rows = [];
      await db.query("savepoint simulation");
      for (const [index, values] of lines.entries()) {
        const raw = Object.fromEntries(
          Object.entries(d.mapping).map(([k, v]) => [k, values[headers.indexOf(v)] ?? ""]),
        );
        await db.query("savepoint candidate");
        try {
          check(values.length <= headers.length, "Check extra cells");
          const result = await apply(c, d.entity, raw, d.policy);
          if (result.review?.kind === "stock" && result.review.tracking === "serial") {
            const serial = result.review.itemId + "/" + result.review.trackingCode;
            check(!serials.has(serial), "trackingCode — remove duplicate serial");
            serials.add(serial);
          }
          rows.push({
            row: index + 2,
            raw,
            fingerprint: result.fingerprint,
            skipped: result.skipped ?? false,
            review: result.review,
            error: "",
          });
        } catch (e) {
          await db.query("rollback to savepoint candidate");
          if (!(
            e instanceof AppError ||
            e instanceof z.ZodError ||
            String((e as { code?: string }).code).startsWith("23")
          ))
            throw e;
          const error =
            e instanceof z.ZodError
              ? e.issues.map((i) => i.path.join(".") + " — " + i.message).join(", ")
              : e instanceof AppError
                ? e.message
                : "Check duplicate code or reference";
          rows.push({ row: index + 2, raw, error });
        }
        await db.query("release savepoint candidate");
      }
      await db.query("rollback to savepoint simulation");
      const errors = rows.filter((r) => r.error).length;
      const receipt = {
        batchId,
        digest,
        mappingHash,
        rows,
        totals: totals(rows.flatMap((r) => (r.review ? [r.review] : []))),
      };
      await db.query(
        `insert into inv.import_batch(company_id,id,entity_type,file_name,file_digest,idempotency_key,state,total_rows,valid_rows,error_rows,mapping,mapping_hash,receipt) values($1,$2,$3,$4,$5,$6,'validated',$7,$8,$9,$10,$11,$12)`,
        [
          co,
          batchId,
          d.entity,
          d.fileName,
          digest,
          d.importKey,
          rows.length,
          rows.length - errors,
          errors,
          mapping,
          mappingHash,
          receipt,
        ],
      );
      for (const row of rows)
        await db.query(
          "insert into inv.import_row(company_id,batch_id,row_no,raw_data,status,errors) values($1,$2,$3,$4,$5,$6)",
          [
            co,
            batchId,
            row.row,
            row,
            row.error ? "error" : "valid",
            JSON.stringify(row.error ? [row.error] : []),
          ],
        );
      return receipt;
    }
    const b = await one(
      c,
      "select * from inv.import_batch where company_id=$1 and id=$2 for update",
      d.batchId,
    );
    check(b.file_digest === d.digest && b.mapping_hash === d.mappingHash, "Review changed");
    if (b.state === "committed") return b.receipt;
    const staged = await db.query(
      "select * from inv.import_row where company_id=$1 and batch_id=$2 order by row_no",
      [co, b.id],
    );
    check(
      b.state === "validated" && b.mapping_hash && b.receipt,
      "Validate this file before importing",
    );
    check(
      d.excluded.every((n) =>
        staged.rows.some((row) => row.row_no === n && row.status === "error"),
      ),
      "Only invalid rows can be excluded from reviewed totals",
    );
    const reviews = [],
      sources = [],
      changes = [];
    if (b.entity_type === "openings") {
      check(d.reconciled, "Reconcile totals before posting");
      await cutover(c, b.mapping.date);
    }
    for (const r of staged.rows) {
      if (d.excluded.includes(r.row_no)) continue;
      check(r.status === "valid", "Correct or exclude row " + r.row_no);
      const result = await apply(
        c,
        b.entity_type,
        r.raw_data.raw,
        b.mapping.policy,
        r.raw_data.fingerprint,
      );
      if (result.review) {
        reviews.push(result.review);
        sources.push({
          key: b.file_digest + "/" + b.mapping.sheet + "/" + r.row_no,
          batch: b.id,
          row: r.row_no,
        });
      } else if (!result.skipped) {
        changes.push({ type: b.entity_type, id: result.id });
        await db.query(
          "update inv.import_row set status='imported',result_id=$4 where company_id=$1 and batch_id=$2 and row_no=$3",
          [co, b.id, r.row_no, result.id],
        );
      }
    }
    const posted = reviews.length ? await postOpening(c, reviews, b.mapping.date, sources) : null;
    if (posted)
      for (const [i, s] of sources.entries())
        await db.query(
          "update inv.import_row set status='imported',result_id=$4 where company_id=$1 and batch_id=$2 and row_no=$3",
          [co, b.id, s.row, posted.documents[i]!.id],
        );
    const receipt = {
      batchId: b.id,
      committed: true,
      imported: reviews.length + changes.length,
      excluded: d.excluded,
      documents: posted?.documents,
      totals: posted?.totals,
    };
    await db.query(
      "update inv.import_batch set receipt=$3,state='committed',committed_at=now() where company_id=$1 and id=$2",
      [co, b.id, receipt],
    );
    return { ...receipt, changes: posted?.changes ?? changes, afterReceipt: posted?.afterReceipt };
  },
);
