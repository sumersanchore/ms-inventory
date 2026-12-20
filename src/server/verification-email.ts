import { NextResponse } from "next/server";
import { identityPreviewEnabled } from "./auth";

export function getVerificationDelivery() {
  const apiKey = process.env.IDENTITY_RESEND_API_KEY?.trim();
  const from = process.env.IDENTITY_EMAIL_FROM?.trim();

  if (apiKey && from) {
    return { mode: "email", apiKey, from } as const;
  }
  if (apiKey || from || !identityPreviewEnabled()) return null;
  return { mode: "sandbox_preview" } as const;
}

export function verificationDeliveryUnavailable() {
  return NextResponse.json(
    { ok: false, code: "DELIVERY_UNAVAILABLE", message: "Account verification delivery is unavailable. Please try again." },
    { status: 503 },
  );
}

export async function sendVerificationEmail(
  delivery: { apiKey: string; from: string },
  email: string,
  code: string,
): Promise<boolean> {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: `Bearer ${delivery.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: delivery.from,
        to: [email],
        subject: "Verify your MS Inventory email",
        text: `Your MS Inventory verification code is ${code}. This code expires in 15 minutes. If you did not request it, you can ignore this email.`,
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return false;
    const receipt: unknown = await response.json();
    return typeof receipt === "object" && receipt !== null
      && "id" in receipt && typeof receipt.id === "string" && receipt.id.length > 0;
  } catch {
    return false;
  }
}
