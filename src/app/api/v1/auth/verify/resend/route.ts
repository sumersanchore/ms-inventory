import { randomInt } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, parseJsonBody } from "@/server/api";
import { checkSameOrigin, getOwnerSessionFromRequest, OWNER_COOKIE, sha256 } from "@/server/auth";
import { getSharedPool } from "@/server/runtime";
import { getVerificationDelivery, sendVerificationEmail, verificationDeliveryUnavailable } from "@/server/verification-email";

export const runtime = "nodejs";

const schema = z.strictObject({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
});

export async function POST(req: NextRequest) {
  if (!checkSameOrigin(req)) return NextResponse.json({ ok: false, code: "ORIGIN_DENIED" }, { status: 403 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  const delivery = getVerificationDelivery();
  if (!delivery) return verificationDeliveryUnavailable();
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

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const code = String(randomInt(100000, 1000000));
      const result = await client.query<{ issued: boolean }>(
        "SELECT inv.auth_resend_verification($1, $2) AS issued",
        [sha256(token), sha256(code)],
      );
      if (!result.rows[0]?.issued) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { ok: false, message: "Please wait before requesting another code." },
          { status: 429, headers: { "Retry-After": "60" } },
        );
      }
      if (delivery.mode === "email" && !await sendVerificationEmail(delivery, session.email, code)) {
        await client.query("ROLLBACK");
        return verificationDeliveryUnavailable();
      }

      await client.query("COMMIT");
      return NextResponse.json(delivery.mode === "email" ? { ok: true } : { ok: true, verificationCodePreview: code });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    return handleApiError(error);
  }
}
