import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSharedPool } from "@/server/runtime";
import {
  clearSessionCookie,
  createSecretToken,
  requireStaffSession,
  setSecureSessionCookie,
  sha256,
  STAFF_COOKIE,
  verifyPassword,
} from "@/server/auth";
import { handleApiError, parseJsonBody } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireStaffSession(req);
  if (!auth.ok) return auth.response;

  try {
    const [companies, events, offers, tickets, jobs, audits] = await Promise.all([
      auth.pool.query("SELECT * FROM inv_staff.list_companies_metadata()"),
      auth.pool.query("SELECT * FROM inv_staff.list_payment_events_metadata(50)"),
      auth.pool.query("SELECT * FROM inv_staff.offer ORDER BY created_at DESC LIMIT 50"),
      auth.pool.query("SELECT * FROM inv_staff.list_tickets_metadata(50)"),
      auth.pool.query("SELECT * FROM inv_staff.list_jobs_metadata(50)"),
      auth.pool.query("SELECT * FROM inv_staff.staff_audit ORDER BY at_time DESC LIMIT 50"),
    ]);
    return NextResponse.json({
      ok: true,
      staff: auth.session,
      companies: companies.rows,
      events: events.rows,
      offers: offers.rows,
      tickets: tickets.rows,
      jobs: jobs.rows,
      audits: audits.rows,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const loginSchema = z.strictObject({
  action: z.literal("login"),
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
  password: z.string().min(1),
  mfaCode: z.string().regex(/^\d{6}$/),
});

const offerSchema = z.strictObject({
  action: z.literal("offer"),
  code: z.string().trim().min(3).max(24).transform((v) => v.toUpperCase()),
  title: z.string().trim().min(2).max(120),
  discountType: z.enum(["percent", "flat_inr"]),
  discountValue: z.string(),
});

export async function POST(req: NextRequest) {
  const parsed = await parseJsonBody(req, z.union([loginSchema, offerSchema]));
  if (!parsed.ok) return parsed.response;

  const pool = getSharedPool();
  if (!pool) return NextResponse.json({ ok: false, code: "SERVICE_UNAVAILABLE" }, { status: 503 });

  if (parsed.data.action === "login") {
    const sRes = await pool.query<{ id: string; password_hash: string; role: string; display_name: string }>(
      "SELECT id, password_hash, role, display_name FROM inv_staff.staff_identity WHERE lower(email) = $1 AND disabled_at IS NULL LIMIT 1",
      [parsed.data.email],
    );
    const st = sRes.rows[0];
    if (!st || !verifyPassword(parsed.data.password, st.password_hash)) {
      return NextResponse.json({ ok: false, code: "INVALID_CREDENTIALS", message: "Staff credentials invalid." }, { status: 401 });
    }
    const token = createSecretToken();
    await pool.query(
      "INSERT INTO inv_staff.staff_session (staff_id, secret_hash, mfa_verified_at, expires_at) VALUES ($1,$2,now(),now() + interval '8 hours')",
      [st.id, sha256(token)],
    );
    await pool.query("INSERT INTO inv_staff.staff_audit (staff_id, action, target_ref) VALUES ($1,'staff.login',$2)", [st.id, parsed.data.email]);
    const res = NextResponse.json({ ok: true, staff: { email: parsed.data.email, role: st.role, name: st.display_name } });
    setSecureSessionCookie(res, STAFF_COOKIE, token, 60 * 60 * 8);
    return res;
  }

  const auth = await requireStaffSession(req);
  if (!auth.ok) return auth.response;
  try {
    const d = parsed.data;
    const ins = await pool.query<{ id: string }>(
      "INSERT INTO inv_staff.offer (code, title, discount_type, discount_value) VALUES ($1,$2,$3,$4) RETURNING id",
      [d.code, d.title, d.discountType, d.discountValue],
    );
    await pool.query("INSERT INTO inv_staff.staff_audit (staff_id, action, target_ref) VALUES ($1,'offer.publish',$2)", [auth.session.staffId, d.code]);
    return NextResponse.json({ ok: true, id: ins.rows[0]!.id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  const pool = getSharedPool();
  const token = req.cookies.get(STAFF_COOKIE)?.value;
  if (pool && token) {
    await pool.query("UPDATE inv_staff.staff_session SET revoked_at = now() WHERE secret_hash = $1", [sha256(token)]).catch(() => {});
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, STAFF_COOKIE);
  return res;
}
