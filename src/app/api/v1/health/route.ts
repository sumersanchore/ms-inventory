import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({
    status: "ok1",
    service: "ms-inventory-web",
    timestamp: new Date().toISOString(),
  });
}
