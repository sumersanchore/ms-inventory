import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import type { PgPool, PgPoolClient } from "@/database";
import { getSharedPool } from "./runtime";

export const OWNER_COOKIE = process.env.IDENTITY_COOKIE_NAME ?? "ms_session";
export const MEMBER_COOKIE = process.env.MEMBER_COOKIE_NAME ?? "ms_member_session";
export const STAFF_COOKIE = process.env.STAFF_COOKIE_NAME ?? "ms_staff_session";

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, encoded: string): boolean {
  const parts = encoded.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expected] = parts;
  if (!salt || !expected) return false;
  const actual = scryptSync(password, salt, 64).toString("hex");
  const a = Buffer.from(actual, "hex");
  const b = Buffer.from(expected, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createSecretToken(): string {
  return randomBytes(32).toString("hex");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function setSecureSessionCookie(res: NextResponse, name: string, token: string, maxAgeSeconds = 60 * 60 * 24 * 14): void {
  res.cookies.set(name, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && (process.env.APP_ORIGIN ?? "").startsWith("https://"),
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export function clearSessionCookie(res: NextResponse, name: string): void {
  res.cookies.set(name, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && (process.env.APP_ORIGIN ?? "").startsWith("https://"),
    path: "/",
    maxAge: 0,
  });
}

export function identityPreviewEnabled(): boolean {
  if (process.env.VERCEL === "1" || process.env.VERCEL_ENV || process.env.VERCEL_URL) return false;
  const origin = URL.parse(process.env.APP_ORIGIN ?? "http://localhost:3000");
  return origin !== null && ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)
    && (process.env.NODE_ENV !== "production" || process.env.IDENTITY_LOCAL_PREVIEW === "true");
}

export function checkSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser / same-origin form post / curl
  try {
    const reqUrl = new URL(req.url);
    const originUrl = new URL(origin);
    if (originUrl.origin === reqUrl.origin) return true;
    const configured = process.env.APP_ORIGIN;
    if (configured && new URL(configured).origin === originUrl.origin) return true;
    return false;
  } catch {
    return false;
  }
}

export async function checkRateLimit(pool: PgPool, key: string, maxAttempts = 20, windowSeconds = 300): Promise<boolean> {
  const res = await pool.query<{ attempts: number; blocked_until: Date | null }>(
    `INSERT INTO inv.auth_rate_limit (key, attempts, window_start, blocked_until)
     VALUES ($1, 1, now(), NULL)
     ON CONFLICT (key) DO UPDATE SET
       attempts = CASE
         WHEN inv.auth_rate_limit.window_start < now() - ($2 || ' seconds')::interval THEN 1
         ELSE inv.auth_rate_limit.attempts + 1
       END,
       window_start = CASE
         WHEN inv.auth_rate_limit.window_start < now() - ($2 || ' seconds')::interval THEN now()
         ELSE inv.auth_rate_limit.window_start
       END,
       blocked_until = CASE
         WHEN inv.auth_rate_limit.window_start < now() - ($2 || ' seconds')::interval THEN NULL
         WHEN inv.auth_rate_limit.attempts + 1 > $3 THEN now() + interval '5 minutes'
         ELSE inv.auth_rate_limit.blocked_until
       END
     RETURNING attempts, blocked_until`,
    [key, String(windowSeconds), maxAttempts],
  );
  const row = res.rows[0];
  if (!row) return true;
  if (row.blocked_until && row.blocked_until.getTime() > Date.now()) return false;
  return row.attempts <= maxAttempts;
}

export interface OwnerSession {
  sessionId: string;
  principalId: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  companyId: string | null;
  legalName: string | null;
  accessEpoch: string | null;
  writeEnabled: boolean;
  isMember?: boolean;
  memberId?: string;
  memberRole?: string;
}

export async function resolveMemberSessionFromToken(pool: PgPool, token: string | undefined): Promise<OwnerSession | null> {
  if (!token) return null;
  try {
    const res = await pool.query<{
      company_id: string;
      member_id: string;
      owner_principal_id?: string;
      display_name: string;
      email: string;
      role: string;
      legal_name: string | null;
      access_epoch: string | null;
      write_enabled: boolean;
    }>("SELECT * FROM inv.auth_resolve_member_session($1)", [sha256(token)]);
    const m = res.rows[0];
    if (!m) return null;
    return {
      sessionId: `member:${m.member_id}`,
      principalId: m.owner_principal_id ?? m.member_id,
      memberId: m.member_id,
      email: m.email,
      displayName: m.display_name,
      emailVerified: true,
      companyId: m.company_id,
      legalName: m.legal_name,
      accessEpoch: m.access_epoch ? String(m.access_epoch) : "1",
      writeEnabled: m.write_enabled,
      isMember: true,
      memberRole: m.role,
    };
  } catch (err) {
    // Migration 016_employee_login.sql not yet applied
    if ((err as { code?: string })?.code === "42883") return null;
    throw err;
  }
}

export async function resolveOwnerSessionFromToken(pool: PgPool, token: string | undefined): Promise<OwnerSession | null> {
  if (!token) return null;
  const res = await pool.query<{
    session_id: string;
    principal_id: string;
    email: string;
    display_name: string | null;
    email_verified_at: Date | null;
  }>("SELECT * FROM inv.auth_resolve_session($1)", [sha256(token)]);
  const row = res.rows[0];
  if (!row) return null;

  const co = row.email_verified_at ? (await pool.query<{
    company_id: string;
    legal_name: string;
    access_epoch: string;
    write_enabled: boolean;
  }>("SELECT * FROM inv.resolve_owner_company($1)", [row.principal_id])).rows[0] : undefined;

  return {
    sessionId: row.session_id,
    principalId: row.principal_id,
    email: row.email,
    displayName: row.display_name ?? row.email.split("@")[0] ?? "Owner",
    emailVerified: row.email_verified_at !== null,
    companyId: co?.company_id ?? null,
    legalName: co?.legal_name ?? null,
    accessEpoch: co ? String(co.access_epoch) : null,
    writeEnabled: co?.write_enabled ?? false,
  };
}

export async function getOwnerSessionFromRequest(req: NextRequest): Promise<OwnerSession | null> {
  const pool = getSharedPool();
  if (!pool) return null;
  const owner = await resolveOwnerSessionFromToken(pool, req.cookies.get(OWNER_COOKIE)?.value);
  if (owner) return owner;
  return resolveMemberSessionFromToken(pool, req.cookies.get(MEMBER_COOKIE)?.value);
}

export async function getServerOwnerSession(): Promise<OwnerSession | null> {
  const pool = getSharedPool();
  if (!pool) return null;
  const store = await cookies();
  const owner = await resolveOwnerSessionFromToken(pool, store.get(OWNER_COOKIE)?.value);
  if (owner) return owner;
  return resolveMemberSessionFromToken(pool, store.get(MEMBER_COOKIE)?.value);
}

export type OwnerAuthResult =
  | { ok: true; session: OwnerSession & { companyId: string }; pool: PgPool }
  | { ok: false; response: NextResponse };

export async function requireOwnerCompany(req: NextRequest, opts: { requireWrite?: boolean } = {}): Promise<OwnerAuthResult> {
  const pool = getSharedPool();
  if (!pool) {
    return { ok: false, response: NextResponse.json({ ok: false, code: "SERVICE_UNAVAILABLE", message: "Database pool unavailable" }, { status: 503 }) };
  }
  const session =
    (await resolveOwnerSessionFromToken(pool, req.cookies.get(OWNER_COOKIE)?.value)) ??
    (await resolveMemberSessionFromToken(pool, req.cookies.get(MEMBER_COOKIE)?.value));
  if (!session) {
    return { ok: false, response: NextResponse.json({ ok: false, code: "UNAUTHENTICATED", message: "Sign in required" }, { status: 401 }) };
  }
  if (!session.emailVerified || !session.companyId) {
    return { ok: false, response: NextResponse.json({ ok: false, code: "SETUP_REQUIRED", message: "Complete business setup first" }, { status: 403 }) };
  }
  if (opts.requireWrite && !session.writeEnabled) {
    return { ok: false, response: NextResponse.json({ ok: false, code: "READ_ONLY", message: "Subscription write access is paused" }, { status: 403 }) };
  }
  return { ok: true, session: { ...session, companyId: session.companyId }, pool };
}

export async function runInTenantTx<T>(
  pool: PgPool,
  companyId: string,
  fn: (client: PgPoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.company_id', $1, true)", [companyId]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export interface StaffSession {
  sessionId: string;
  staffId: string;
  email: string;
  displayName: string;
  role: "super_admin";
  mfaVerified: boolean;
}

export async function resolveStaffSessionFromToken(pool: PgPool, token: string | undefined): Promise<StaffSession | null> {
  if (!token) return null;
  const res = await pool.query<{
    session_id: string;
    staff_id: string;
    email: string;
    display_name: string;
    role: StaffSession["role"];
    mfa_verified_at: Date | null;
    disabled_at: Date | null;
  }>(
    `SELECT s.id AS session_id, st.id AS staff_id, st.email, st.display_name, st.role,
            s.mfa_verified_at, st.disabled_at
     FROM inv_staff.staff_session s
     JOIN inv_staff.staff_identity st ON st.id = s.staff_id
     WHERE s.secret_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND st.role = 'super_admin'`,
    [sha256(token)],
  );
  const row = res.rows[0];
  if (!row || row.disabled_at) return null;
  return {
    sessionId: row.session_id,
    staffId: row.staff_id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    mfaVerified: row.mfa_verified_at !== null,
  };
}

export async function requireStaffSession(req: NextRequest): Promise<
  | { ok: true; session: StaffSession; pool: PgPool }
  | { ok: false; response: NextResponse }
> {
  const pool = getSharedPool();
  if (!pool) {
    return { ok: false, response: NextResponse.json({ ok: false, code: "SERVICE_UNAVAILABLE" }, { status: 503 }) };
  }
  const session = await resolveStaffSessionFromToken(pool, req.cookies.get(STAFF_COOKIE)?.value);
  if (!session || !session.mfaVerified) {
    return { ok: false, response: NextResponse.json({ ok: false, code: "STAFF_AUTH_REQUIRED", message: "Isolated staff MFA session required" }, { status: 401 }) };
  }
  return { ok: true, session, pool };
}
