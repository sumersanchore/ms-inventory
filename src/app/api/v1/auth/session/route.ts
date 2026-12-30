import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSharedPool } from "@/server/runtime";
import {
  checkRateLimit,
  checkSameOrigin,
  clearSessionCookie,
  createSecretToken,
  getOwnerSessionFromRequest,
  MEMBER_COOKIE,
  OWNER_COOKIE,
  setSecureSessionCookie,
  sha256,
  verifyPassword,
} from "@/server/auth";
import { handleApiError, parseJsonBody } from "@/server/api";

export const runtime = "nodejs";

const loginSchema = z.strictObject({
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Password is required").max(128),
});

export async function GET(req: NextRequest) {
  const session = await getOwnerSessionFromRequest(req);
  if (!session) return NextResponse.json({ ok: false, code: "UNAUTHENTICATED" }, { status: 401 });
  return NextResponse.json({ ok: true, user: session });
}

export async function POST(req: NextRequest) {
  const parsed = await parseJsonBody(req, loginSchema);
  if (!parsed.ok) return parsed.response;

  const pool = getSharedPool();
  if (!pool) return NextResponse.json({ ok: false, code: "SERVICE_UNAVAILABLE" }, { status: 503 });

  if (!(await checkRateLimit(pool, `login:${parsed.data.email}`, 20, 300))) {
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED", message: "Too many sign-in attempts. Try again in 5 minutes." },
      { status: 429 },
    );
  }

  try {
    const pRes = await pool.query<{
      principal_id: string;
      password_hash: string | null;
      email_verified_at: Date | null;
      disabled_at: Date | null;
    }>(
      "SELECT * FROM inv.auth_lookup_login($1)",
      [parsed.data.email],
    );
    const p = pRes.rows[0];
    if (!p || !p.password_hash || p.disabled_at || !verifyPassword(parsed.data.password, p.password_hash)) {
      // Fallback: check if this email belongs to an active employee with a login password
      try {
        const mRes = await pool.query<{
          company_id: string;
          member_id: string;
          display_name: string;
          email: string;
          role: string;
          password_hash: string;
        }>("SELECT company_id, member_id, display_name, email, role, password_hash FROM inv.auth_lookup_member_login($1)", [parsed.data.email]);
        const m = mRes.rows[0];
        if (m && m.password_hash && verifyPassword(parsed.data.password, m.password_hash)) {
          const mToken = createSecretToken();
          await pool.query("SELECT inv.auth_create_member_session($1, $2, $3, 14)", [m.company_id, m.member_id, sha256(mToken)]);
          const res = NextResponse.json({
            ok: true,
            emailVerified: true,
            isMember: true,
            role: m.role,
            companyId: m.company_id,
            redirectTo: "/app/a05-overview",
          });
          clearSessionCookie(res, OWNER_COOKIE);
          setSecureSessionCookie(res, MEMBER_COOKIE, mToken);
          return res;
        }
      } catch (err) {
        // Ignore if migration 016_employee_login.sql has not been applied yet
        if ((err as { code?: string })?.code !== "42883") throw err;
      }

      return NextResponse.json(
        { ok: false, code: "INVALID_CREDENTIALS", message: "Email or password is incorrect." },
        { status: 401 },
      );
    }

    const token = createSecretToken();
    await pool.query(
      "SELECT inv.auth_create_session($1, $2, 14)",
      [p.principal_id, sha256(token)],
    );
    if (!p.email_verified_at) {
      const completed = await pool.query<{ completed: boolean }>(
        "SELECT inv.auth_complete_unverified_session($1) AS completed", [sha256(token)],
      );
      if (!completed.rows[0]?.completed) throw new Error("Could not complete account registration");
    }

    const coRes = await pool.query<{ company_id: string; legal_name: string }>(
      "SELECT company_id, legal_name FROM inv.resolve_owner_company($1)",
      [p.principal_id],
    );
    const co = coRes.rows[0];

    const res = NextResponse.json({
      ok: true,
      emailVerified: true,
      companyId: co?.company_id ?? null,
      redirectTo: co ? "/app/a05-overview" : "/app/a03-setup",
    });
    setSecureSessionCookie(res, OWNER_COOKIE, token);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  const pool = getSharedPool();
  if (!checkSameOrigin(req)) return NextResponse.json({ ok: false, code: "ORIGIN_DENIED" }, { status: 403 });
  const token = req.cookies.get(OWNER_COOKIE)?.value;
  const memberToken = req.cookies.get(MEMBER_COOKIE)?.value;
  if (pool) {
    try {
      if (token) await pool.query("SELECT inv.auth_revoke_session($1)", [sha256(token)]);
      if (memberToken) {
        await pool.query("SELECT inv.auth_revoke_member_session($1)", [sha256(memberToken)]).catch(() => {});
      }
    } catch (error) {
      return handleApiError(error);
    }
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, OWNER_COOKIE);
  clearSessionCookie(res, MEMBER_COOKIE);
  return res;
}
