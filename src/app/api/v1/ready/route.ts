import { NextResponse } from "next/server";
import { checkDatabaseReadiness } from "@/database";
import { getExpectedMigrationDigests, getSharedPool } from "@/server/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const pool = getSharedPool();
  if (!pool) {
    return NextResponse.json(
      { status: "unavailable", database: "unconfigured", timestamp: new Date().toISOString() },
      { status: 503 },
    );
  }
  const readiness = await Promise.resolve()
    .then(() => checkDatabaseReadiness(pool, getExpectedMigrationDigests()))
    .catch(() => ({ database: "unknown" as const, migrations: "unknown" as const }));
  const ok = readiness.database === "up" && readiness.migrations === "ready";
  return NextResponse.json(
    {
      status: ok ? "ready" : "degraded",
      ...readiness,
      timestamp: new Date().toISOString(),
    },
    { status: ok ? 200 : 503 },
  );
}
