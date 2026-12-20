import { randomInt } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSharedPool } from "@/server/runtime";
import { checkRateLimit, createSecretToken, hashPassword, identityPreviewEnabled, OWNER_COOKIE, setSecureSessionCookie, sha256 } from "@/server/auth";
import { handleApiError, parseJsonBody } from "@/server/api";

export const runtime = "nodejs";

const schema = z.strictObject({
  name: z.string().trim().min(2, "Enter owner name (at least 2 characters)").max(120),
  email: z.string().trim().email("Enter a valid email address").transform((v) => v.toLowerCase()),
  password: z.string().min(12, "Password must be at least 12 characters").max(128),
  terms: z.union([z.literal("accepted"), z.literal(true)]),
});

export async function POST(req: NextRequest) {
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  if (!identityPreviewEnabled()) {
    return NextResponse.json({ ok: false, code: "DELIVERY_UNAVAILABLE", message: "Account verification delivery is unavailable." }, { status: 503 });
  }
  const pool = getSharedPool();
  if (!pool) return NextResponse.json({ ok: false, code: "SERVICE_UNAVAILABLE", message: "Database unavailable" }, { status: 503 });

  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!(await checkRateLimit(pool, `register:${ip}`, 30, 300))) {
    return NextResponse.json({ ok: false, code: "RATE_LIMITED", message: "Too many attempts. Wait a few minutes." }, { status: 429 });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const code = String(randomInt(100000, 1000000));
    const { rows: [principal] } = await client.query<{ principal_id: string | null; conflict: boolean }>(
      "SELECT * FROM inv.auth_register_owner($1, $2, $3, $4, $5)",
      [parsed.data.name, parsed.data.email, hashPassword(parsed.data.password), "terms-2026-12", sha256(code)],
    );
    if (!principal?.principal_id || principal.conflict) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { ok: false, code: "REGISTRATION_EXISTS", message: "An account with this email already exists. Please sign in." },
        { status: 409 },
      );
    }
    const principalId = principal.principal_id;
    const token = createSecretToken();
    await client.query("SELECT inv.auth_create_session($1, $2, 14)", [principalId, sha256(token)]);
    await client.query("COMMIT");

    const res = NextResponse.json(
      {
        ok: true,
        principalId,
        email: parsed.data.email,
        verificationRequired: true,
        deliveryMode: "sandbox_preview",
        verificationCodePreview: code,
      },
      { status: 201 },
    );
    setSecureSessionCookie(res, OWNER_COOKIE, token);
    return res;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    return handleApiError(err);
  } finally {
    client.release();
  }
}
