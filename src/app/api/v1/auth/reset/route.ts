import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSharedPool } from "@/server/runtime";
import { checkRateLimit, createSecretToken, hashPassword, identityPreviewEnabled, sha256 } from "@/server/auth";
import { handleApiError, parseJsonBody } from "@/server/api";

export const runtime = "nodejs";

const requestSchema = z.strictObject({
  action: z.literal("request"),
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
});
const confirmSchema = z.strictObject({
  action: z.literal("confirm"),
  token: z.string().min(16),
  newPassword: z.string().min(12, "Password must be at least 12 characters").max(128),
});
const schema = z.union([requestSchema, confirmSchema]);

export async function POST(req: NextRequest) {
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  const pool = getSharedPool();
  if (!pool) return NextResponse.json({ ok: false, code: "SERVICE_UNAVAILABLE" }, { status: 503 });

  if (parsed.data.action === "request") {
    if (!identityPreviewEnabled()) {
      return NextResponse.json({ ok: false, code: "DELIVERY_UNAVAILABLE", message: "Account recovery delivery is unavailable." }, { status: 503 });
    }
    if (!(await checkRateLimit(pool, `reset:${parsed.data.email}`, 10, 300))) {
      return NextResponse.json({ ok: false, code: "RATE_LIMITED", message: "Too many recovery requests." }, { status: 429 });
    }
    try {
      const token = createSecretToken();
      const result = await pool.query<{ principal_id: string | null }>(
        "SELECT inv.auth_create_password_reset($1, $2) AS principal_id", [parsed.data.email, sha256(token)],
      );
      return NextResponse.json({
        ok: true,
        message: "Local recovery preview processed.",
        ...(result.rows[0]?.principal_id ? { deliveryMode: "sandbox_preview", resetTokenPreview: token } : {}),
      });
    } catch (err) {
      return handleApiError(err);
    }
  }

  try {
    const result = await pool.query<{ consumed: boolean }>(
      "SELECT inv.auth_consume_password_reset($1, $2) AS consumed",
      [sha256(parsed.data.token), hashPassword(parsed.data.newPassword)],
    );
    if (!result.rows[0]?.consumed) {
      return NextResponse.json({ ok: false, code: "INVALID_TOKEN", message: "Recovery token is invalid or expired." }, { status: 400 });
    }
    return NextResponse.json({ ok: true, message: "Password updated. Sign in with your new password." });
  } catch (err) {
    return handleApiError(err);
  }
}
