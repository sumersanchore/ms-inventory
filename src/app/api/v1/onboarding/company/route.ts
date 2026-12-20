import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSharedPool } from "@/server/runtime";
import { getOwnerSessionFromRequest } from "@/server/auth";
import { handleApiError, parseJsonBody } from "@/server/api";

export const runtime = "nodejs";

const schema = z.strictObject({
  setupId: z.string().uuid(),
  legalName: z.string().trim().min(2, "Enter legal business name").max(160),
  tradeName: z.string().trim().max(160).optional(),
  industry: z.string().trim().max(80).optional(),
  stateCode: z.string().trim().length(2, "Use 2-letter state code (e.g. MH, KA, GJ)").transform((v) => v.toUpperCase()),
  address: z.string().trim().min(5, "Enter registered business address").max(300),
  pinCode: z.string().trim().regex(/^\d{6}$/, "Enter valid 6-digit PIN code"),
  phone: z.string().trim().max(24).optional(),
  taxStatus: z.enum(["unregistered", "registered", "composition"]),
  gstin: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i.test(v),
      "Enter a valid 15-character GSTIN",
    ),
  fiscalStart: z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, "Use MM-DD (e.g. 04-01)").default("04-01"),
  warehouseCode: z.string().trim().min(2).max(24).transform((v) => v.toUpperCase()).default("MAIN"),
  warehouseName: z.string().trim().min(2).max(120).default("Primary Warehouse"),
  enabledModules: z.array(z.enum(["production", "job_work", "tools"])).default(["production", "job_work", "tools"]),
});

export async function POST(req: NextRequest) {
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  const pool = getSharedPool();
  if (!pool) return NextResponse.json({ ok: false, code: "SERVICE_UNAVAILABLE" }, { status: 503 });

  const session = await getOwnerSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ ok: false, code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });
  }

  if (!session.emailVerified) return NextResponse.json({ ok: false, code: "VERIFICATION_REQUIRED" }, { status: 403 });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [session.principalId]);
    const existingCo = await client.query<{ company_id: string }>(
      "SELECT company_id FROM inv.resolve_owner_company($1)", [session.principalId],
    );
    const existing = existingCo.rows[0];
    if (existing) {
      await client.query("SELECT set_config('app.company_id', $1, true)", [existing.company_id]);
      const replay = await client.query<{ company_id: string; warehouse_id: string }>(
        "SELECT company_id, warehouse_id FROM inv.onboarding_submission WHERE principal_id = $1 AND setup_id = $2",
        [session.principalId, parsed.data.setupId],
      );
      if (replay.rows[0]) {
        await client.query("COMMIT");
        return NextResponse.json({
          ok: true, replayed: true, companyId: replay.rows[0].company_id, warehouseId: replay.rows[0].warehouse_id,
        });
      }
      await client.query("ROLLBACK");
      return NextResponse.json(
        { ok: false, code: "COMPANY_ALREADY_EXISTS", message: "This owner account already has an active company.", companyId: existing.company_id },
        { status: 409 },
      );
    }

    const companyId = randomUUID();
    // Set transaction-local tenant context FIRST so FORCE RLS policies pass cleanly for inv_app!
    await client.query("SELECT set_config('app.company_id', $1, true)", [companyId]);

    await client.query(
      `INSERT INTO inv.company (id, owner_id, legal_name, timezone, currency)
       VALUES ($1, $2, $3, 'Asia/Kolkata', 'INR')`,
      [companyId, session.principalId, parsed.data.legalName],
    );
    await client.query("INSERT INTO inv.stream (company_id) VALUES ($1)", [companyId]);
    await client.query(
      `INSERT INTO inv.subscription (company_id, state, paid_until, limits)
       VALUES ($1, 'trial', now() + interval '14 days', $2::jsonb)`,
      [companyId, JSON.stringify({ warehouses: 2, skus: 10000, movement_documents: 5000, storage_bytes: 2147483648 })],
    );
    await client.query(
      `INSERT INTO inv.company_settings
         (company_id, trade_name, industry, address, state_code, pin_code, phone, email, tax_status, gstin, fiscal_start, enabled_modules)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)`,
      [
        companyId,
        parsed.data.tradeName ?? parsed.data.legalName,
        parsed.data.industry ?? "Manufacturing",
        parsed.data.address,
        parsed.data.stateCode,
        parsed.data.pinCode,
        parsed.data.phone ?? null,
        session.email,
        parsed.data.taxStatus,
        parsed.data.gstin ? parsed.data.gstin.toUpperCase() : null,
        parsed.data.fiscalStart,
        JSON.stringify(parsed.data.enabledModules),
      ],
    );

    const whRes = await client.query<{ id: string }>(
      `INSERT INTO inv.warehouse (company_id, code, name, address, state_code, is_default)
       VALUES ($1, $2, $3, $4, $5, true) RETURNING id`,
      [companyId, parsed.data.warehouseCode, parsed.data.warehouseName, parsed.data.address, parsed.data.stateCode],
    );
    const warehouseId = whRes.rows[0]!.id;

    // Default sellable and hold locations
    await client.query(
      `INSERT INTO inv.location (company_id, code, name, bucket, warehouse_id)
       VALUES ($1, $2, 'Sellable Stock', 'sellable', $4),
              ($1, $3, 'Inspection Hold', 'hold', $4)`,
      [companyId, `${parsed.data.warehouseCode}-SELLABLE`, `${parsed.data.warehouseCode}-HOLD`, warehouseId],
    );

    // Default industrial base units (idempotent bootstrap)
    await client.query(
      `INSERT INTO inv.unit (company_id, symbol, places)
       VALUES ($1, 'pcs', 0), ($1, 'kg', 3), ($1, 'm', 3), ($1, 'ltr', 3), ($1, 'box', 0), ($1, 'nos', 0)
       ON CONFLICT (company_id, symbol) DO NOTHING`,
      [companyId],
    );

    // Default document numbering series
    await client.query(
      `INSERT INTO inv.invoice_series (company_id, doc_kind, prefix, padding)
       VALUES ($1, 'purchase_order', 'PO', 4),
              ($1, 'grn', 'GRN', 4),
              ($1, 'purchase_bill', 'BILL', 4),
              ($1, 'quote', 'QT', 4),
              ($1, 'sale_order', 'SO', 4),
              ($1, 'dispatch', 'DC', 4),
              ($1, 'invoice', 'INV', 4),
              ($1, 'payment', 'PAY', 4)
       ON CONFLICT DO NOTHING`,
      [companyId],
    );

    // Default tax code versions
    await client.query(
      `INSERT INTO inv.tax_code_version (company_id, code, name, rate, effective_from, is_default)
       VALUES ($1, 'GST0', 'Exempt / 0%', 0, '2024-04-01', false),
              ($1, 'GST5', 'GST 5%', 5, '2024-04-01', false),
              ($1, 'GST12', 'GST 12%', 12, '2024-04-01', false),
              ($1, 'GST18', 'GST 18%', 18, '2024-04-01', true),
              ($1, 'GST28', 'GST 28%', 28, '2024-04-01', false)
       ON CONFLICT DO NOTHING`,
      [companyId],
    );

    await client.query(
      `INSERT INTO inv.onboarding_submission (principal_id, setup_id, company_id, warehouse_id)
       VALUES ($1, $2, $3, $4)`,
      [session.principalId, parsed.data.setupId, companyId, warehouseId],
    );

    await client.query("COMMIT");
    return NextResponse.json({ ok: true, companyId, warehouseId, setupVersion: 1 }, { status: 201 });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    return handleApiError(err);
  } finally {
    client.release();
  }
}
