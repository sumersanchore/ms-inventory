import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSharedPool } from "@/server/runtime";
import { createSecretToken, getOwnerSessionFromRequest, OWNER_COOKIE, setSecureSessionCookie, sha256 } from "@/server/auth";
import { handleApiError, parseJsonBody } from "@/server/api";

export const runtime = "nodejs";

const schema = z.strictObject({
  email: z.string().trim().email().transform((v) => v.toLowerCase()).optional(),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit verification code"),
});

export async function POST(req: NextRequest) {
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  const pool = getSharedPool();
  if (!pool) return NextResponse.json({ ok: false, code: "SERVICE_UNAVAILABLE" }, { status: 503 });

  try {
    const session = await getOwnerSessionFromRequest(req);
    const currentToken = req.cookies.get(OWNER_COOKIE)?.value;
    if (!currentToken || !session || (parsed.data.email && parsed.data.email !== session.email)) {
      return NextResponse.json({ ok: false, code: "UNAUTHENTICATED", message: "Sign in to verify your address." }, { status: 401 });
    }
    if (session.emailVerified) return NextResponse.json({ ok: true, emailVerified: true });

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query<{ verified: boolean }>(
        "SELECT inv.auth_verify_email($1, $2) AS verified", [session.principalId, sha256(parsed.data.code)],
      );
      if (!result.rows[0]?.verified) {
        // Commit the failed attempt so the verification limit persists.
        await client.query("COMMIT");
        return NextResponse.json({ ok: false, code: "INVALID_CODE", message: "The verification code is invalid, expired, or locked." }, { status: 400 });
      }

      const revoke = await client.query<{ revoked: boolean }>(
        "SELECT inv.auth_revoke_session($1) AS revoked", [sha256(currentToken)],
      );
      if (!revoke.rows[0]?.revoked) {
        await client.query("ROLLBACK");
        return NextResponse.json({ ok: false, message: "Sign in again to verify your address." }, { status: 401 });
      }

      const token = createSecretToken();
      await client.query("SELECT inv.auth_create_session($1, $2, 14)", [session.principalId, sha256(token)]);
      await client.query("COMMIT");
      const response = NextResponse.json({ ok: true, emailVerified: true });
      setSecureSessionCookie(response, OWNER_COOKIE, token);
      return response;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
