import { parseMigrationEnv } from "@/lib/config";
import { getMigrationStatus, runMigrations } from "./migrate";
import { createPgPool } from "./connection";
import { runPhase00SeedCheck } from "./seed";

function getDbConfigFromEnv() {
  const env = parseMigrationEnv({
    NODE_ENV: process.env.NODE_ENV,
    MIGRATION_DATABASE_URL: process.env.MIGRATION_DATABASE_URL,
    PG_SSL_MODE: process.env.PG_SSL_MODE,
    PG_STATEMENT_TIMEOUT_MS: process.env.PG_STATEMENT_TIMEOUT_MS,
    PG_LOCK_TIMEOUT_MS: process.env.PG_LOCK_TIMEOUT_MS,
    LOG_LEVEL: process.env.LOG_LEVEL,
  });

  return env;
}

async function main(): Promise<void> {
  const command = process.argv[2];
  if (!command || !["setup", "migrate", "status", "seed"].includes(command)) {
    console.error("Usage: cli <setup|migrate|status|seed>");
    process.exitCode = 1;
    return;
  }

  const env = getDbConfigFromEnv();
  const target = new URL(env.MIGRATION_DATABASE_URL);
  const database = target.pathname.slice(1);
  const isolated = ["ms_inventory_dev", "ms_inventory_test"].includes(database)
    && process.env.MS_ISOLATED_DB === database
    && ["127.0.0.1", "localhost", "[::1]", "postgres"].includes(target.hostname);
  const release = (command === "migrate" || command === "seed")
    && process.env.MS_RELEASE_DB === database
    && (env.PG_SSL_MODE === "verify-full" || (database === "postgres" && env.PG_SSL_MODE === "require"));
  const isSupabasePooler = target.hostname.endsWith(".pooler.supabase.com");
  const allowedUser = target.username === "inv_migrator"
    || (isSupabasePooler && /^inv_migrator\.[a-z0-9]+$/i.test(target.username))
    || (release && (target.username === "postgres" || (isSupabasePooler && /^postgres\.[a-z0-9]+$/i.test(target.username))))
    || (command === "seed" && database === "postgres" && env.PG_SSL_MODE === "require" && env.NODE_ENV !== "production");
  if (command !== "status" && (!allowedUser || target.search
      || (!isolated && !release && !(command === "seed" && database === "postgres" && env.NODE_ENV !== "production"))
      || (command === "setup" && (database !== "ms_inventory_dev" || env.NODE_ENV === "production")))) {
    throw new Error("Use inv_migrator and confirm the intended isolated or release database.");
  }
  const pool = createPgPool({
    connectionString: env.MIGRATION_DATABASE_URL,
    max: 2,
    statementTimeoutMs: env.PG_STATEMENT_TIMEOUT_MS,
    lockTimeoutMs: env.PG_LOCK_TIMEOUT_MS,
    sslMode: env.PG_SSL_MODE,
  });

  try {
    if (command === "migrate" || command === "setup") {
      const client = await pool.connect();
      try {
        const role = await client.query<{ allowed: boolean }>(
          "SELECT (rolname = 'inv_migrator' AND NOT rolsuper AND NOT rolbypassrls) OR ($1::boolean AND rolname = 'postgres') AS allowed FROM pg_roles WHERE rolname = current_user",
          [release],
        );
        if (!role.rows[0]?.allowed) throw new Error("Migration requires the restricted inv_migrator role.");
        const result = await runMigrations(client);
        console.log(
          JSON.stringify({
            event: "db.migrate",
            applied: result.applied,
            skipped: result.skipped,
          }),
        );
      } finally {
        client.release();
      }
      return;
    }

    if (command === "status") {
      const client = await pool.connect();
      try {
        const status = await getMigrationStatus(client);
        console.log(JSON.stringify({ event: "db.status", ...status }, null, 2));
        if (status.drifted.length > 0) {
          process.exitCode = 1;
        }
      } finally {
        client.release();
      }
      return;
    }

    if (command === "seed") {
      const seedResult = await runPhase00SeedCheck(pool, env.NODE_ENV);
      console.log(JSON.stringify({ event: "db.seed", ...seedResult }));
    }
  } finally {
    await pool.end();
  }
}

main().catch((err: unknown) => {
  const code = err && typeof err === "object" && "code" in err && typeof err.code === "string"
    ? err.code
    : undefined;
  const rawMessage = err instanceof Error ? err.message : "Database CLI error";
  const message = rawMessage.replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted-url]");
  console.error(JSON.stringify({ level: "error", event: "db.cli.error", ...(code ? { code } : {}), message }));
  process.exitCode = 1;
});
