import { randomInt } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, parseJsonBody } from "@/server/api";
import { getOwnerSessionFromRequest, identityPreviewEnabled, OWNER_COOKIE, sha256 } from "@/server/auth";
import { getSharedPool } from "@/server/runtime";

export const runtime = "nodejs";

const schema = z.strictObject({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
});

export async function POST(req: NextRequest) {
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  if (!identityPreviewEnabled()) {
    return NextResponse.json({ ok: false, message: "Account verification delivery is unavailable." }, { status: 503 });
  }
  const pool = getSharedPool();
  if (!pool) return NextResponse.json({ ok: false, code: "SERVICE_UNAVAILABLE" }, { status: 503 });

  try {
    const token = req.cookies.get(OWNER_COOKIE)?.value;
    const session = await getOwnerSessionFromRequest(req);
    if (!token || !session || session.emailVerified || session.email !== parsed.data.email) {
      return NextResponse.json(
        { ok: false, message: "Sign in with the address you want to verify." },
        { status: 401 },
      );
    }

    const code = String(randomInt(100000, 1000000));
    const result = await pool.query<{ issued: boolean }>(
      "SELECT inv.auth_resend_verification($1, $2) AS issued",
      [sha256(token), sha256(code)],
    );
    if (!result.rows[0]?.issued) {
      return NextResponse.json(
        { ok: false, message: "Please wait before requesting another code." },
        { status: 429, headers: { "Retry-After": "60" } },
      );
    }

    return NextResponse.json({ ok: true, verificationCodePreview: code });
  } catch (error) {
    return handleApiError(error);
  }
}
