import dns from "node:dns";
import pg from "pg";
import { uuidSchema } from "@/validations";

dns.setDefaultResultOrder("verbatim");

const { Pool } = pg;

export type PgPool = pg.Pool;
export type PgPoolClient = pg.PoolClient;

export interface DatabasePoolConfig {
  connectionString: string;
  max?: number;
  idleTimeoutMillis?: number;
  connectionTimeoutMillis?: number;
  statementTimeoutMs?: number;
  lockTimeoutMs?: number;
  sslMode?: "disable" | "require" | "verify-full";
}

export interface TransactionOptions {
  isolationLevel?: "READ COMMITTED" | "REPEATABLE READ";
  readOnly?: boolean;
  statementTimeoutMs?: number;
  lockTimeoutMs?: number;
}

export function createPgPool(config: DatabasePoolConfig): PgPool {
  const ssl =
    config.sslMode && config.sslMode !== "disable"
      ? { rejectUnauthorized: config.sslMode === "verify-full" }
      : false;

  const pool = new Pool({
    statement_timeout: config.statementTimeoutMs ?? 15000,
    lock_timeout: config.lockTimeoutMs ?? 5000,
    connectionString: config.connectionString,
    max: config.max ?? 10,
    idleTimeoutMillis: config.idleTimeoutMillis ?? 30_000,
    connectionTimeoutMillis: config.connectionTimeoutMillis ?? 5_000,
    ssl,
    application_name: "ms-inventory",
  });
  pool.on("error", () => console.error(JSON.stringify({event:"db.idle_error"})));
  return pool;
}

export async function withTransaction<T>(
  pool: PgPool,
  fn: (client: PgPoolClient) => Promise<T>,
  options: TransactionOptions = {},
): Promise<T> {
  const client = await pool.connect();
  const isolation = options.isolationLevel ?? "READ COMMITTED";
  const accessMode = options.readOnly ? "READ ONLY" : "READ WRITE";

  try {
    await client.query(`BEGIN ISOLATION LEVEL ${isolation} ${accessMode}`);
    if (options.statementTimeoutMs !== undefined) {
      await client.query("SELECT set_config('statement_timeout', $1, true)", [
        String(options.statementTimeoutMs),
      ]);
    }
    if (options.lockTimeoutMs !== undefined) {
      await client.query("SELECT set_config('lock_timeout', $1, true)", [
        String(options.lockTimeoutMs),
      ]);
    }

    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Ignore rollback failure so the original error surfaces
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function withTenantTransaction<T>(
  pool: PgPool,
  companyId: string,
  fn: (client: PgPoolClient) => Promise<T>,
  options: TransactionOptions = {},
): Promise<T> {
  const validatedCompanyId = uuidSchema.parse(companyId);

  return withTransaction(
    pool,
    async (client) => {
      await client.query("SELECT set_config('app.company_id', $1, true)", [validatedCompanyId]);
      return fn(client);
    },
    options,
  );
}

export interface DatabaseReadiness {
  database: "up" | "down";
  migrations: "ready" | "pending" | "drift" | "unknown";
  appliedCount?: number;
  pendingCount?: number;
}

export async function checkDatabaseReadiness(
  pool: PgPool,
  expectedMigrations: readonly { version: string; checksum: string }[],
): Promise<DatabaseReadiness> {
  let client: PgPoolClient | undefined;
  try {
    client = await pool.connect();
    await client.query("SELECT 1");
  } catch {
    client?.release(true);
    return { database: "down", migrations: "unknown" };
  }

  try {
    const regResult = await client.query<{ exists: boolean }>(
      "SELECT to_regclass('inv_meta.schema_migrations') IS NOT NULL AS exists",
    );
    if (!regResult.rows[0]?.exists) {
      return {
        database: "up",
        migrations: expectedMigrations.length > 0 ? "pending" : "ready",
        appliedCount: 0,
        pendingCount: expectedMigrations.length,
      };
    }

    const appliedRows = await client.query<{ version: string; checksum: string }>(
      "SELECT version, checksum FROM inv_meta.schema_migrations ORDER BY version ASC",
    );
    const appliedMap = new Map(appliedRows.rows.map((r) => [r.version, r.checksum]));

    for (const migration of expectedMigrations) {
      const appliedChecksum = appliedMap.get(migration.version);
      if (appliedChecksum !== undefined && appliedChecksum !== migration.checksum) {
        return {
          database: "up",
          migrations: "drift",
          appliedCount: appliedRows.rows.length,
        };
      }
    }

    const pendingCount = expectedMigrations.filter((m) => !appliedMap.has(m.version)).length;
    return {
      database: "up",
      migrations: pendingCount === 0 ? "ready" : "pending",
      appliedCount: appliedRows.rows.length,
      pendingCount,
    };
  } catch {
    return { database: "up", migrations: "unknown" };
  } finally {
    client.release();
  }
}
