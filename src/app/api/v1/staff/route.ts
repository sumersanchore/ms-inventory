import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function staffUnavailable() {
  return NextResponse.json({
    ok: false,
    code: "STAFF_AUTH_UNAVAILABLE",
    message: "Super Admin access is unavailable until isolated MFA is configured.",
  }, { status: 503 });
}

export const GET = staffUnavailable;
export const POST = staffUnavailable;
export const DELETE = staffUnavailable;
