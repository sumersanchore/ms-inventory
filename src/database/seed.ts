import { checkDatabaseReadiness, type PgPool } from "./connection";
import { loadMigrationFiles } from "./migrate";

export interface SeedResult {
  phase: "00";
  seeded: false;
  message: string;
  appliedCount: number;
}

/**
 * Phase 00 contains no business modules or tenant seed fixtures (per Phase 00 scope).
 * Verifies the database is non-production and baseline migrations are applied cleanly.
 */
export async function runPhase00SeedCheck(
  pool: PgPool,
  nodeEnv: string | undefined,
): Promise<SeedResult> {
  if (nodeEnv === "production") {
    throw new Error("Refusing to run development seed in NODE_ENV=production");
  }

  const expected = loadMigrationFiles().map((m) => ({
    version: m.version,
    checksum: m.checksum,
  }));
  const readiness = await checkDatabaseReadiness(pool, expected);

  if (readiness.database !== "up") {
    throw new Error("Database is unreachable. Start isolated PostgreSQL before running db:seed.");
  }
  if (readiness.migrations !== "ready") {
    throw new Error(
      `Database migrations are not ready (state=${readiness.migrations}). Run pnpm db:migrate first.`,
    );
  }

  return {
    phase: "00",
    seeded: false,
    message:
      "Phase 00 baseline verified: no business module seed data exists yet (business fixtures begin in Phase 01+).",
    appliedCount: readiness.appliedCount ?? 0,
  };
}
