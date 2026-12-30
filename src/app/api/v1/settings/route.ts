import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError, parseJsonBody } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;
  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const company = await client.query("SELECT id, legal_name, timezone, currency, lock_through::text, access_epoch::text, write_enabled FROM inv.company WHERE id = $1", [auth.session.companyId]);
      const settings = await client.query("SELECT * FROM inv.company_settings WHERE company_id = $1", [auth.session.companyId]);
      const sub = await client.query("SELECT state, paid_until, grace_until, limits FROM inv.subscription WHERE company_id = $1", [auth.session.companyId]);
      const rules = await client.query("SELECT * FROM inv.notification_rule WHERE company_id = $1 ORDER BY name ASC", [auth.session.companyId]);
      const series = await client.query("SELECT * FROM inv.invoice_series WHERE company_id = $1 ORDER BY doc_kind ASC", [auth.session.companyId]);
      const taxCodes = await client.query("SELECT * FROM inv.tax_code_version WHERE company_id = $1 ORDER BY rate ASC", [auth.session.companyId]);
      const tickets = await client.query("SELECT * FROM inv.ticket WHERE company_id = $1 ORDER BY created_at DESC LIMIT 50", [auth.session.companyId]);
      const grants = await client.query("SELECT * FROM inv.support_grant WHERE company_id = $1 ORDER BY created_at DESC LIMIT 50", [auth.session.companyId]);
      const audits = await client.query("SELECT id, action, subject, reason, at_time FROM inv.audit_event WHERE company_id = $1 ORDER BY at_time DESC LIMIT 100", [auth.session.companyId]);
      return {
        company: company.rows[0] ?? null,
        settings: settings.rows[0] ?? null,
        subscription: sub.rows[0] ?? null,
        rules: rules.rows,
        series: series.rows,
        taxCodes: taxCodes.rows,
        tickets: tickets.rows,
        grants: grants.rows,
        audits: audits.rows,
      };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.discriminatedUnion("section", [
  z.strictObject({ section: z.literal("rule"), name: z.string().min(2), kind: z.enum(["low_stock", "overdue_po", "overdue_tool", "pending_job_work", "sync_conflict", "expiry_soon", "draft_po"]), channel: z.enum(["in_app", "email", "webhook"]).default("in_app"), target: z.string().optional(), isAutomation: z.boolean().default(false) }),
  z.strictObject({
    section: z.literal("tax"),
    legalName: z.string().min(2),
    tradeName: z.string().max(160).optional(),
    taxStatus: z.enum(["unregistered", "registered", "composition"]),
    gstin: z.string().max(15).optional(),
    fiscalStart: z.string().default("04-01"),
    stateCode: z.string().max(2).optional(),
    address: z.string().max(300).optional(),
    pinCode: z.string().max(10).optional(),
    phone: z.string().max(30).optional(),
    email: z.string().max(120).optional(),
    bankName: z.string().max(100).optional(),
    bankAccountNo: z.string().max(40).optional(),
    bankIfsc: z.string().max(20).optional(),
    bankBranch: z.string().max(100).optional(),
    upiId: z.string().max(80).optional(),
    invoiceTerms: z.string().max(600).optional(),
  }),
  z.strictObject({ section: z.literal("series"), docKind: z.string().min(2), prefix: z.string().min(1).max(16).transform((v) => v.toUpperCase()), padding: z.coerce.number().int().min(1).max(10).default(4) }),
  z.strictObject({ section: z.literal("inventory"), lockThrough: z.string().optional().nullable(), enabledModules: z.array(z.enum(["production", "job_work", "tools"])) }),
  z.strictObject({ section: z.literal("ticket"), subject: z.string().min(3).max(160), category: z.string().default("general"), priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"), message: z.string().min(3).max(2000) }),
  z.strictObject({ section: z.literal("grant"), scope: z.enum(["metadata", "sync_diagnostics", "ledger_read"]), reason: z.string().min(3).max(300), hours: z.coerce.number().int().min(1).max(72).default(24) }),
  z.strictObject({ section: z.literal("revoke_grant"), grantId: z.string().uuid() }),
  z.strictObject({ section: z.literal("checkout_preview"), plan: z.enum(["monthly_499", "annual_4999"]) }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;
  if (auth.session.isMember) {
    return NextResponse.json(
      { ok: false, code: "OWNER_ONLY", message: "Only the company owner can change company, GST, or bank settings." },
      { status: 403 },
    );
  }
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  const d = parsed.data;
  try {
    const out = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      if (d.section === "rule") {
        const ins = await client.query<{ id: string }>(
          `INSERT INTO inv.notification_rule (company_id, name, kind, channel, target, is_automation)
           VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
          [auth.session.companyId, d.name, d.kind, d.channel, d.target || null, d.isAutomation],
        );
        return { id: ins.rows[0]!.id };
      }
      if (d.section === "tax") {
        await client.query("UPDATE inv.company SET legal_name = $2, version = version + 1 WHERE id = $1", [auth.session.companyId, d.legalName]);
        const billingPrefs = {
          bankName: d.bankName?.trim() || "",
          bankAccountNo: d.bankAccountNo?.trim() || "",
          bankIfsc: d.bankIfsc?.trim().toUpperCase() || "",
          bankBranch: d.bankBranch?.trim() || "",
          upiId: d.upiId?.trim() || "",
          invoiceTerms: d.invoiceTerms?.trim() || "",
        };
        await client.query(
          `UPDATE inv.company_settings
           SET trade_name = coalesce($2, trade_name),
               tax_status = $3,
               gstin = $4,
               fiscal_start = $5,
               state_code = coalesce($6, state_code),
               address = coalesce($7, address),
               pin_code = coalesce($8, pin_code),
               phone = coalesce($9, phone),
               email = coalesce($10, email),
               preferences = coalesce(preferences, '{}'::jsonb) || $11::jsonb,
               version = version + 1,
               updated_at = now()
           WHERE company_id = $1`,
          [
            auth.session.companyId,
            d.tradeName?.trim() || null,
            d.taxStatus,
            d.gstin ? d.gstin.toUpperCase() : null,
            d.fiscalStart,
            d.stateCode?.trim() || null,
            d.address?.trim() || null,
            d.pinCode?.trim() || null,
            d.phone?.trim() || null,
            d.email?.trim() || null,
            JSON.stringify({ billing: billingPrefs }),
          ],
        );
        return { saved: true };
      }
      if (d.section === "series") {
        await client.query(
          `INSERT INTO inv.invoice_series (company_id, doc_kind, prefix, padding, is_default)
           VALUES ($1,$2,$3,$4,true)
           ON CONFLICT (company_id, doc_kind, prefix) DO UPDATE SET padding = EXCLUDED.padding, is_default = true`,
          [auth.session.companyId, d.docKind, d.prefix, d.padding],
        );
        return { saved: true };
      }
      if (d.section === "inventory") {
        await client.query("UPDATE inv.company SET lock_through = $2::date, version = version + 1 WHERE id = $1", [auth.session.companyId, d.lockThrough || null]);
        await client.query("UPDATE inv.company_settings SET enabled_modules = $2::jsonb, version = version + 1 WHERE company_id = $1", [auth.session.companyId, JSON.stringify(d.enabledModules)]);
        return { saved: true };
      }
      if (d.section === "ticket") {
        const ins = await client.query<{ id: string }>(
          `INSERT INTO inv.ticket (company_id, subject, category, priority, messages)
           VALUES ($1,$2,$3,$4,$5::jsonb) RETURNING id`,
          [auth.session.companyId, d.subject, d.category, d.priority, JSON.stringify([{ by: "owner", text: d.message, at: new Date().toISOString() }])],
        );
        return { id: ins.rows[0]!.id };
      }
      if (d.section === "grant") {
        const ins = await client.query<{ id: string }>(
          `INSERT INTO inv.support_grant (company_id, scope, reason, expires_at)
           VALUES ($1,$2,$3,now() + ($4 || ' hours')::interval) RETURNING id`,
          [auth.session.companyId, d.scope, d.reason, String(d.hours)],
        );
        return { id: ins.rows[0]!.id };
      }
      if (d.section === "revoke_grant") {
        await client.query("UPDATE inv.support_grant SET revoked_at = now() WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.grantId]);
        return { revoked: true };
      }
      // Sandbox checkout intent (never fakes live payment settlement!)
      return {
        mode: "sandbox_simulated",
        plan: d.plan,
        amountInr: d.plan === "annual_4999" ? "4999.00" : "499.00",
        message: "Live payment gateway credentials are not configured. Webhook settlement runs in sandbox mode only.",
      };
    });
    return NextResponse.json({ ok: true, ...out });
  } catch (err) {
    return handleApiError(err);
  }
}
