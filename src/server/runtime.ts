import { parseServerEnv, type ServerEnv } from "@/lib/config";
import { createPgPool, loadMigrationFiles, type PgPool } from "@/database";
import { createLogger, type Logger } from "@/server";

const globalForRuntime = globalThis as typeof globalThis & {
  __msInventoryPool?: PgPool;
  __msInventoryLogger?: Logger;
};

export function getAppLogger(): Logger {
  if (!globalForRuntime.__msInventoryLogger) {
    const level = (process.env.LOG_LEVEL as ServerEnv["LOG_LEVEL"] | undefined) ?? "info";
    globalForRuntime.__msInventoryLogger = createLogger(level);
  }
  return globalForRuntime.__msInventoryLogger;
}

export function getOptionalServerEnv():
  | { ok: true; env: ServerEnv }
  | { ok: false; message: string } {
  try {
    return { ok: true, env: parseServerEnv(process.env) };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Invalid server configuration",
    };
  }
}

export function getSharedPool(): PgPool | null {
  if (globalForRuntime.__msInventoryPool) {
    return globalForRuntime.__msInventoryPool;
  }

  const parsed = getOptionalServerEnv();
  if (!parsed.ok) {
    return null;
  }

  globalForRuntime.__msInventoryPool = createPgPool({
    connectionString: parsed.env.DATABASE_URL,
    max: parsed.env.PGPOOL_MAX,
    idleTimeoutMillis: parsed.env.PG_IDLE_TIMEOUT_MS,
    connectionTimeoutMillis: parsed.env.PG_CONNECTION_TIMEOUT_MS,
    statementTimeoutMs: parsed.env.PG_STATEMENT_TIMEOUT_MS,
    lockTimeoutMs: parsed.env.PG_LOCK_TIMEOUT_MS,
    sslMode: parsed.env.PG_SSL_MODE,
  });

  return globalForRuntime.__msInventoryPool;
}

export function getExpectedMigrationDigests(): { version: string; checksum: string }[] {
  return loadMigrationFiles().map((m) => ({
    version: m.version,
    checksum: m.checksum,
  }));
}
