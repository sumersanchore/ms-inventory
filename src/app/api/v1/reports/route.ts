import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runInTenantTx } from "@/server/auth";
import { requireModulePermission } from "@/server/rbac";
import { handleApiError, parseJsonBody, toCsv } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireModulePermission(req, "reports", "view");
  if (!auth.ok) return auth.response;
  const key = req.nextUrl.searchParams.get("report") ?? "summary";

  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const rev = (await client.query<{ head: string }>("SELECT head::text FROM inv.stream WHERE company_id = $1", [auth.session.companyId])).rows[0]?.head ?? "0";
      const asOf = new Date().toISOString();

      if (key === "valuation") {
        const r = await client.query(
          `SELECT i.id, i.sku, i.name, u.symbol AS unit_symbol,
                  coalesce(ic.owned, 0)::text AS owned_qty,
                  coalesce(ic.carrying, 0)::text AS carrying_value,
                  CASE WHEN coalesce(ic.owned, 0) > 0 THEN round(ic.carrying / ic.owned, 6)::text ELSE '0' END AS avg_cost
           FROM inv.item i
           JOIN inv.unit u ON (u.company_id, u.id) = (i.company_id, i.base_unit_id)
           LEFT JOIN inv.item_cost ic ON (ic.company_id, ic.item_id) = (i.company_id, i.id)
           WHERE i.company_id = $1 AND i.archived_at IS NULL ORDER BY carrying DESC, i.name ASC`,
          [auth.session.companyId],
        );
        return { asOf, rev, rows: r.rows };
      }

      if (key === "ageing") {
        const r = await client.query(
          `SELECT i.id, i.sku, i.name, u.symbol AS unit_symbol,
                  coalesce(ic.owned, 0)::text AS owned_qty,
                  coalesce(ic.carrying, 0)::text AS carrying_value,
                  (SELECT max(d.business_date)::text FROM inv.movement m JOIN inv.doc_line dl ON (dl.company_id, dl.id) = (m.company_id, m.line_id) JOIN inv.document d ON (d.company_id, d.id) = (dl.company_id, dl.doc_id) WHERE m.company_id = i.company_id AND m.item_id = i.id) AS last_move_date
           FROM inv.item i JOIN inv.unit u ON (u.company_id, u.id) = (i.company_id, i.base_unit_id)
           LEFT JOIN inv.item_cost ic ON (ic.company_id, ic.item_id) = (i.company_id, i.id)
           WHERE i.company_id = $1 AND coalesce(ic.owned, 0) > 0 ORDER BY last_move_date ASC NULLS FIRST`,
          [auth.session.companyId],
        );
        return { asOf, rev, rows: r.rows };
      }

      if (key === "trade") {
        const r = await client.query(
          `SELECT d.id, d.kind, d.number, d.business_date::text, p.name AS party_name,
                  coalesce((SELECT sum(coalesce(dl.net, 0)) FROM inv.doc_line dl WHERE dl.company_id = d.company_id AND dl.doc_id = d.id), 0)::text AS line_net,
                  coalesce((d.snapshot->>'total')::numeric, 0)::text AS doc_total
           FROM inv.document d LEFT JOIN inv.party p ON (p.company_id, p.id) = (d.company_id, d.party_id)
           WHERE d.company_id = $1 AND d.kind IN ('invoice','sell_now','purchase_bill','credit_note','vendor_credit','expense')
           ORDER BY d.business_date DESC LIMIT 200`,
          [auth.session.companyId],
        );
        return { asOf, rev, rows: r.rows };
      }

      if (key === "factory") {
        const runs = await client.query(
          `SELECT pr.id, d.number, i.name AS output_name, pr.state, pr.planned_qty::text, pr.produced_qty::text,
                  coalesce((SELECT sum(w.delta) FROM inv.wip_entry w WHERE w.company_id = pr.company_id AND w.run_id = pr.id), 0)::text AS wip_value
           FROM inv.production_run pr JOIN inv.document d ON (d.company_id, d.id) = (pr.company_id, pr.order_doc)
           JOIN inv.recipe r ON (r.company_id, r.id) = (pr.company_id, pr.recipe_id)
           JOIN inv.item i ON (i.company_id, i.id) = (r.company_id, r.output_item)
           WHERE pr.company_id = $1`,
          [auth.session.companyId],
        );
        const jobs = await client.query(
          `SELECT jt.doc_id AS id, d.number, p.name AS processor_name, d.state,
                  (SELECT coalesce(sum(dl.base_qty), 0)::text FROM inv.doc_line dl WHERE dl.company_id = jt.company_id AND dl.doc_id = jt.doc_id) AS sent_qty
           FROM inv.job_terms jt JOIN inv.document d ON (d.company_id, d.id) = (jt.company_id, jt.doc_id)
           JOIN inv.party p ON (p.company_id, p.id) = (jt.company_id, jt.processor_party_id)
           WHERE jt.company_id = $1`,
          [auth.session.companyId],
        );
        const tools = await client.query(
          `SELECT a.key_id AS id, a.tag, a.condition, e.name AS holder_name, c.due_on::text
           FROM inv.checkout c JOIN inv.asset a ON (a.company_id, a.key_id) = (c.company_id, c.key_id)
           JOIN inv.employee e ON (e.company_id, e.id) = (c.company_id, c.employee_id)
           WHERE c.company_id = $1 AND c.return_doc IS NULL ORDER BY c.due_on ASC`,
          [auth.session.companyId],
        );
        return { asOf, rev, runs: runs.rows, jobs: jobs.rows, tools: tools.rows };
      }

      if (key === "exceptions") {
        const audits = await client.query("SELECT id, action, subject, reason, at_time FROM inv.audit_event WHERE company_id = $1 ORDER BY at_time DESC LIMIT 100", [auth.session.companyId]);
        const holds = await client.query("SELECT lr.id, lr.action, lr.reason, sk.code, lr.created_at FROM inv.lot_recall lr JOIN inv.stock_key sk ON (sk.company_id, sk.id) = (lr.company_id, lr.key_id) WHERE lr.company_id = $1 ORDER BY lr.created_at DESC LIMIT 50", [auth.session.companyId]);
        const conflicts = await client.query("SELECT id, kind, outcome, result, received_at FROM inv.command_receipt WHERE company_id = $1 AND outcome <> 'applied' ORDER BY received_at DESC LIMIT 50", [auth.session.companyId]);
        return { asOf, rev, audits: audits.rows, holds: holds.rows, conflicts: conflicts.rows };
      }

      const exportsRes = await client.query("SELECT id, report_key, format, state, file_name, row_count, created_at FROM inv.export_job WHERE company_id = $1 ORDER BY created_at DESC LIMIT 20", [auth.session.companyId]);
      return { asOf, rev, exports: exportsRes.rows };
    });

    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

const exportSchema = z.strictObject({ reportKey: z.enum(["valuation", "ageing", "trade", "factory", "exceptions"]) });

export async function POST(req: NextRequest) {
  const auth = await requireModulePermission(req, "reports", "view");
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, exportSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const out = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const r = await client.query<{ sku: string; name: string; owned_qty: string; carrying_value: string }>(
        `SELECT i.sku, i.name, coalesce(ic.owned, 0)::text AS owned_qty, coalesce(ic.carrying, 0)::text AS carrying_value
         FROM inv.item i LEFT JOIN inv.item_cost ic ON (ic.company_id, ic.item_id) = (i.company_id, i.id)
         WHERE i.company_id = $1 ORDER BY i.name ASC`,
        [auth.session.companyId],
      );
      const csv = toCsv(["SKU", "Name", "OwnedQty", "CarryingValueINR"], r.rows.map((x) => [x.sku, x.name, x.owned_qty, x.carrying_value]));
      const fileName = `ms-inventory-${parsed.data.reportKey}-${new Date().toISOString().slice(0, 10)}.csv`;
      await client.query(
        `INSERT INTO inv.export_job (company_id, report_key, format, state, file_name, content_text, row_count, expires_at)
         VALUES ($1,$2,'csv','ready',$3,$4,$5,now() + interval '7 days')`,
        [auth.session.companyId, parsed.data.reportKey, fileName, csv, r.rows.length],
      );
      return { fileName, csv, rowCount: r.rows.length };
    });
    return NextResponse.json({ ok: true, ...out });
  } catch (err) {
    return handleApiError(err);
  }
}
