import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSharedPool } from "@/server/runtime";
import { getOwnerSessionFromRequest, sha256 } from "@/server/auth";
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
    if (!session || (parsed.data.email && parsed.data.email !== session.email)) {
      return NextResponse.json({ ok: false, code: "UNAUTHENTICATED", message: "Sign in to verify your address." }, { status: 401 });
    }
    if (!session.emailVerified) {
      const result = await pool.query<{ verified: boolean }>(
        "SELECT inv.auth_verify_email($1, $2) AS verified", [session.principalId, sha256(parsed.data.code)],
      );
      if (!result.rows[0]?.verified) {
        return NextResponse.json({ ok: false, code: "INVALID_CODE", message: "The verification code is invalid, expired, or locked." }, { status: 400 });
      }
    }
    return NextResponse.json({ ok: true, emailVerified: true });
  } catch (err) {
    return handleApiError(err);
  }
}
