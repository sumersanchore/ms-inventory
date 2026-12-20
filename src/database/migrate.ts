import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export interface QueryableClient {
  query<R = Record<string, unknown>>(
    text: string,
    values?: unknown[],
  ): Promise<{ rows: R[] }>;
}

export interface MigrationFile {
  version: string;
  name: string;
  filename: string;
  sql: string;
  checksum: string;
}

export interface AppliedMigrationRecord extends Record<string, unknown> {
  version: string;
  name: string;
  checksum: string;
  applied_at: string;
}

export interface MigrationStatusReport {
  applied: AppliedMigrationRecord[];
  pending: { version: string; name: string; filename: string; checksum: string }[];
  drifted: { version: string; filename: string; expected: string; actual: string }[];
}

export const MIGRATION_ADVISORY_LOCK_KEY = 728391042;

export class UnknownExistingSchemaError extends Error {
  constructor() {
    super(
      "Refusing to initialize migration registry: schema `inv` already exists without `inv_meta.schema_migrations`. Use an isolated empty database.",
    );
    this.name = "UnknownExistingSchemaError";
  }
}

export class MigrationChecksumMismatchError extends Error {
  constructor(version: string, filename: string) {
    super(
      `Migration checksum mismatch for ${version} (${filename}). Released migrations must never be modified.`,
    );
    this.name = "MigrationChecksumMismatchError";
  }
}

export function getDefaultMigrationsDir(): string {
  return path.resolve(process.cwd(), "src/database/migrations");
}

export function computeMigrationChecksum(sql: string): string {
  const normalized = sql.replace(/\r\n/g, "\n");
  return createHash("sha256").update(normalized, "utf8").digest("hex");
}

/**
 * Unwraps a single outer `BEGIN; ... COMMIT;` block (used by reference SQL files)
 * so the migration runner executes the DDL and registry insert in one atomic transaction.
 */
export function stripOuterTransactionBlock(sql: string): string {
  const trimmed = sql.trim();
  const beginMatch = /^BEGIN\s*;\s*/i.exec(trimmed);
  const commitMatch = /\s*COMMIT\s*;\s*$/i.exec(trimmed);
  if (beginMatch && commitMatch) {
    return trimmed
      .slice(beginMatch[0].length, trimmed.length - commitMatch[0].length)
      .trim();
  }
  return trimmed;
}

export function loadMigrationFiles(migrationsDir = getDefaultMigrationsDir()): MigrationFile[] {
  const entries = readdirSync(/*turbopackIgnore: true*/ migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".sql"))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, "en"));

  return entries.map((filename) => {
    const match = /^(\d+)_([a-zA-Z0-9_]+)\.sql$/.exec(filename);
    if (!match || !match[1] || !match[2]) {
      throw new Error(`Invalid migration filename format: ${filename}. Expected NNN_name.sql`);
    }
    const rawSql = readFileSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ migrationsDir, filename), "utf8");
    return {
      version: filename === "005_phase02_masters.sql" ? "005.1" : match[1],
      name: match[2],
      filename,
      sql: rawSql,
      checksum: computeMigrationChecksum(rawSql),
    };
  });
}

async function ensureRegistry(client: QueryableClient): Promise<void> {
  const regExists = await client.query<{ exists: boolean }>(
    "SELECT to_regclass('inv_meta.schema_migrations') IS NOT NULL AS exists",
  );

  if (!regExists.rows[0]?.exists) {
    const invSchemaExists = await client.query<{ exists: boolean }>(
      "SELECT EXISTS(SELECT 1 FROM information_schema.schemata WHERE schema_name = 'inv') AS exists",
    );
    if (invSchemaExists.rows[0]?.exists) {
      throw new UnknownExistingSchemaError();
    }

    await client.query("CREATE SCHEMA IF NOT EXISTS inv_meta");
    await client.query(`
      CREATE TABLE IF NOT EXISTS inv_meta.schema_migrations (
        version text PRIMARY KEY,
        name text NOT NULL,
        checksum text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);
  }
}

export async function runMigrations(
  client: QueryableClient,
  migrationsDir = getDefaultMigrationsDir(),
): Promise<{ applied: string[]; skipped: string[] }> {
  const files = loadMigrationFiles(migrationsDir);
  const applied: string[] = [];
  const skipped: string[] = [];

  await client.query("SELECT pg_advisory_lock($1)", [MIGRATION_ADVISORY_LOCK_KEY]);
  try {
    const info = await client.query<{ supported?: boolean }>(
      "SELECT current_setting('server_version_num')::int >= 170000 AS supported",
    );
    if (info.rows[0]?.supported === false) {
      throw new Error("PostgreSQL 17+ required");
    }

    await ensureRegistry(client);

    const existing = await client.query<AppliedMigrationRecord>(
      "SELECT version, name, checksum, applied_at::text FROM inv_meta.schema_migrations ORDER BY version ASC",
    );
    const existingMap = new Map(existing.rows.map((row) => [row.version, row]));
    // Older installations could record masters as 005 before the identity correction existed.
    // Move that registry entry only when the original name and checksum both match.
    const legacy = existingMap.get("005");
    const masters = files.find((file) => file.version === "005.1");
    if (masters && legacy?.name === masters.name && legacy.checksum === masters.checksum) {
      if (existingMap.has(masters.version)) {
        throw new MigrationChecksumMismatchError("005", masters.filename);
      }
      existingMap.delete(legacy.version);
      existingMap.set(masters.version, { ...legacy, version: masters.version });
    }

    for (const file of files) {
      const recorded = existingMap.get(file.version);
      if (recorded && (recorded.checksum !== file.checksum || recorded.name !== file.name)) {
        throw new MigrationChecksumMismatchError(file.version, file.filename);
      }
    }

    if (masters && legacy?.name === masters.name && legacy.checksum === masters.checksum) {
      await client.query("UPDATE inv_meta.schema_migrations SET version = $1 WHERE version = $2", [
        masters.version,
        legacy.version,
      ]);
    }
    for (const file of files) {
      const recorded = existingMap.get(file.version);
      if (recorded) {
        skipped.push(file.filename);
        continue;
      }

      const executableSql = stripOuterTransactionBlock(file.sql);
      await client.query("BEGIN");
      try {
        await client.query(executableSql);
        await client.query(
          "INSERT INTO inv_meta.schema_migrations (version, name, checksum) VALUES ($1, $2, $3)",
          [file.version, file.name, file.checksum],
        );
        await client.query("COMMIT");
        applied.push(file.filename);
      } catch (err) {
        try {
          await client.query("ROLLBACK");
        } catch {
          // Preserve original migration failure
        }
        throw err;
      }
    }

    return { applied, skipped };
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [MIGRATION_ADVISORY_LOCK_KEY]).catch(() => {
      // Connection closing will also release session advisory locks
    });
  }
}

export async function getMigrationStatus(
  client: QueryableClient,
  migrationsDir = getDefaultMigrationsDir(),
): Promise<MigrationStatusReport> {
  const files = loadMigrationFiles(migrationsDir);
  const regExists = await client.query<{ exists: boolean }>(
    "SELECT to_regclass('inv_meta.schema_migrations') IS NOT NULL AS exists",
  );

  if (!regExists.rows[0]?.exists) {
    return {
      applied: [],
      pending: files.map((f) => ({
        version: f.version,
        name: f.name,
        filename: f.filename,
        checksum: f.checksum,
      })),
      drifted: [],
    };
  }

  const existing = await client.query<AppliedMigrationRecord>(
    "SELECT version, name, checksum, applied_at::text FROM inv_meta.schema_migrations ORDER BY version ASC",
  );
  const existingMap = new Map(existing.rows.map((row) => [row.version, row]));
  const legacy = existingMap.get("005");
  const masters = files.find((file) => file.version === "005.1");
  if (masters && legacy?.name === masters.name && legacy.checksum === masters.checksum && !existingMap.has(masters.version)) {
    existingMap.delete(legacy.version);
    existingMap.set(masters.version, { ...legacy, version: masters.version });
  }

  const pending: MigrationStatusReport["pending"] = [];
  const drifted: MigrationStatusReport["drifted"] = [];

  for (const file of files) {
    const recorded = existingMap.get(file.version);
    if (!recorded) {
      pending.push({
        version: file.version,
        name: file.name,
        filename: file.filename,
        checksum: file.checksum,
      });
    } else if (recorded.checksum !== file.checksum) {
      drifted.push({
        version: file.version,
        filename: file.filename,
        expected: recorded.checksum,
        actual: file.checksum,
      });
    }
  }

  return {
    applied: existing.rows,
    pending,
    drifted,
  };
}

