import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runInTenantTx } from "@/server/auth";
import { requireModulePermission } from "@/server/rbac";
import { AppError, handleApiError, parseJsonBody, todayInTimezone } from "@/server/api";
import { ensureStockKey, newUuid, nextDocNumber } from "@/server/ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireModulePermission(req, "tools", "view");
  if (!auth.ok) return auth.response;
  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const assets = await client.query(
        `SELECT a.key_id, a.tag, a.condition, a.next_service::text, a.retired_at,
                sk.code AS serial_code, i.sku, i.name AS item_name,
                (SELECT e.name FROM inv.checkout c JOIN inv.employee e ON (e.company_id, e.id) = (c.company_id, c.employee_id)
                 WHERE c.company_id = a.company_id AND c.key_id = a.key_id AND c.return_doc IS NULL LIMIT 1) AS holder_name,
                (SELECT c.issue_doc FROM inv.checkout c WHERE c.company_id = a.company_id AND c.key_id = a.key_id AND c.return_doc IS NULL LIMIT 1) AS active_issue_doc,
                (SELECT c.due_on::text FROM inv.checkout c WHERE c.company_id = a.company_id AND c.key_id = a.key_id AND c.return_doc IS NULL LIMIT 1) AS due_on
         FROM inv.asset a
         JOIN inv.stock_key sk ON (sk.company_id, sk.id) = (a.company_id, a.key_id)
         JOIN inv.item i ON (i.company_id, i.id) = (sk.company_id, sk.item_id)
         WHERE a.company_id = $1 ORDER BY a.tag ASC`,
        [auth.session.companyId],
      );
      const checkouts = await client.query(
        `SELECT c.issue_doc, c.key_id, a.tag, e.name AS employee_name, c.due_on::text, c.return_doc
         FROM inv.checkout c
         JOIN inv.asset a ON (a.company_id, a.key_id) = (c.company_id, c.key_id)
         JOIN inv.employee e ON (e.company_id, e.id) = (c.company_id, c.employee_id)
         WHERE c.company_id = $1 ORDER BY c.return_doc NULLS FIRST, c.due_on ASC LIMIT 100`,
        [auth.session.companyId],
      );
      const services = await client.query(
        `SELECT ts.id, a.tag, ts.service_type, ts.result, ts.cost::text, ts.vendor_name, ts.next_service_on::text, ts.notes, ts.performed_at
         FROM inv.tool_service ts JOIN inv.asset a ON (a.company_id, a.key_id) = (ts.company_id, ts.key_id)
         WHERE ts.company_id = $1 ORDER BY ts.performed_at DESC LIMIT 100`,
        [auth.session.companyId],
      );
      return { assets: assets.rows, checkouts: checkouts.rows, services: services.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("register"), itemId: z.string().uuid(), tag: z.string().trim().min(2).max(60), nextService: z.string().optional() }),
  z.strictObject({ action: z.literal("issue"), keyId: z.string().uuid(), employeeId: z.string().uuid(), dueOn: z.string() }),
  z.strictObject({ action: z.literal("return"), keyId: z.string().uuid(), damaged: z.boolean().default(false), notes: z.string().max(300).optional() }),
  z.strictObject({ action: z.literal("service"), keyId: z.string().uuid(), serviceType: z.enum(["repair", "calibration", "inspection", "retirement"]), result: z.enum(["pass", "fail", "retired"]), cost: z.string().default("0"), vendorName: z.string().max(100).optional(), nextServiceOn: z.string().optional(), notes: z.string().max(300).optional() }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireModulePermission(req, "tools", "create", { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  const d = parsed.data;
  try {
    const out = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const day = todayInTimezone();

      if (d.action === "register") {
        const key = await ensureStockKey(client, auth.session.companyId, d.itemId, "serial", d.tag);
        await client.query(
          "INSERT INTO inv.asset (company_id, key_id, tag, next_service, condition) VALUES ($1,$2,$3,$4,'good')",
          [auth.session.companyId, key.id, d.tag, d.nextService || null],
        );
        return { keyId: key.id, tag: d.tag };
      }

      if (d.action === "issue") {
        const asset = (await client.query<{ condition: string; tag: string }>("SELECT condition, tag FROM inv.asset WHERE company_id = $1 AND key_id = $2 FOR UPDATE", [auth.session.companyId, d.keyId])).rows[0];
        if (!asset) throw new AppError("ASSET_NOT_FOUND", "Asset not found.", 404);
        if (asset.condition === "checked_out" || asset.condition === "damaged" || asset.condition === "in_service" || asset.condition === "retired") {
          throw new AppError("TOOL_UNAVAILABLE", `Tool ${asset.tag} is ${asset.condition} and cannot be issued until available.`, 409);
        }
        const openCheckout = await client.query("SELECT 1 FROM inv.checkout WHERE company_id = $1 AND key_id = $2 AND return_doc IS NULL LIMIT 1", [auth.session.companyId, d.keyId]);
        if (openCheckout.rows.length > 0) {
          throw new AppError("TOOL_ALREADY_ISSUED", `Tool ${asset.tag} already has an active checkout.`, 409);
        }
        const docId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "tool_issue", day);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, posted_at) VALUES ($1,$2,'tool_issue','posted',$3,$4,clock_timestamp())`, [auth.session.companyId, docId, num, day]);
        await client.query(`INSERT INTO inv.checkout (company_id, issue_doc, key_id, employee_id, due_on) VALUES ($1,$2,$3,$4,$5)`, [auth.session.companyId, docId, d.keyId, d.employeeId, d.dueOn]);
        await client.query("UPDATE inv.asset SET condition = 'checked_out' WHERE company_id = $1 AND key_id = $2", [auth.session.companyId, d.keyId]);
        return { issueDoc: docId, number: num };
      }

      if (d.action === "return") {
        const chk = (await client.query<{ issue_doc: string }>("SELECT issue_doc FROM inv.checkout WHERE company_id = $1 AND key_id = $2 AND return_doc IS NULL FOR UPDATE", [auth.session.companyId, d.keyId])).rows[0];
        if (!chk) throw new AppError("NOT_CHECKED_OUT", "Tool is not currently checked out.", 409);
        const docId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "tool_return", day);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, snapshot, posted_at) VALUES ($1,$2,'tool_return','posted',$3,$4,$5::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, JSON.stringify({ damaged: d.damaged, notes: d.notes ?? "" })]);
        await client.query("UPDATE inv.checkout SET return_doc = $3 WHERE company_id = $1 AND issue_doc = $2 AND key_id = $4", [auth.session.companyId, chk.issue_doc, docId, d.keyId]);
        await client.query("UPDATE inv.asset SET condition = $3 WHERE company_id = $1 AND key_id = $2", [auth.session.companyId, d.keyId, d.damaged ? "damaged" : "good"]);
        return { returnDoc: docId, number: num, condition: d.damaged ? "damaged" : "good" };
      }

      // Service (T04)
      const activeOut = await client.query("SELECT 1 FROM inv.checkout WHERE company_id = $1 AND key_id = $2 AND return_doc IS NULL", [auth.session.companyId, d.keyId]);
      if (activeOut.rows.length > 0) throw new AppError("STILL_CHECKED_OUT", "Return the tool before completing maintenance.", 409);
      await client.query(
        `INSERT INTO inv.tool_service (company_id, key_id, service_type, result, cost, vendor_name, next_service_on, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [auth.session.companyId, d.keyId, d.serviceType, d.result, d.cost, d.vendorName ?? null, d.nextServiceOn || null, d.notes ?? null],
      );
      const nextCond = d.result === "pass" ? "good" : d.result === "retired" ? "retired" : "damaged";
      await client.query(
        "UPDATE inv.asset SET condition = $3, next_service = coalesce($4::date, next_service), retired_at = CASE WHEN $3 = 'retired' THEN now() ELSE retired_at END WHERE company_id = $1 AND key_id = $2",
        [auth.session.companyId, d.keyId, nextCond, d.nextServiceOn || null],
      );
      return { saved: true, condition: nextCond };
    });
    return NextResponse.json({ ok: true, ...out }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
