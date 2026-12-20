import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import EmbeddedPostgres from "embedded-postgres";

const require = createRequire(import.meta.url);
const embeddedEntry = require.resolve("embedded-postgres");
const pgRequire = createRequire(embeddedEntry);
const pg = pgRequire("pg");
const { default: getBinaries } = await import(
  pathToFileURL(path.join(path.dirname(embeddedEntry), "binary.js")).href
);
const { pg_ctl } = await getBinaries();

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, ".pgdata", "dev");
const LOG_FILE = path.join(DATA_DIR, "postgres.log");
const PORT = Number(process.env.PG_LOCAL_PORT ?? 5432);
const SUPERUSER = "postgres";
const SUPERPASS = "local_dev_postgres_change_me";
const MIGRATOR_PASS = "local_dev_migrator_change_me";
const APP_PASS = "local_dev_app_change_me";

function isRunning() {
  if (!existsSync(path.join(DATA_DIR, "PG_VERSION"))) return false;
  try {
    execFileSync(pg_ctl, ["-D", DATA_DIR, "status"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

async function ensureClusterInitialized() {
  if (existsSync(path.join(DATA_DIR, "PG_VERSION"))) {
    return;
  }
  mkdirSync(DATA_DIR, { recursive: true });
  const pgInstance = new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    port: PORT,
    user: SUPERUSER,
    password: SUPERPASS,
    persistent: true,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
  });
  await pgInstance.initialise();
}

async function ensureDatabasesAndRoles() {
  const client = new pg.Client({
    host: "127.0.0.1",
    port: PORT,
    user: SUPERUSER,
    password: SUPERPASS,
    database: "postgres",
  });
  await client.connect();
  try {
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inv_migrator') THEN
          CREATE ROLE inv_migrator WITH LOGIN PASSWORD '${MIGRATOR_PASS}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inv_app') THEN
          CREATE ROLE inv_app WITH LOGIN PASSWORD '${APP_PASS}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
        END IF;
      END $$;
    `);

    for (const dbName of ["ms_inventory_dev", "ms_inventory_test"]) {
      const exists = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
      if (exists.rows.length === 0) {
        await client.query(`CREATE DATABASE ${dbName} OWNER inv_migrator`);
      }
      await client.query(`GRANT CREATE ON DATABASE ${dbName} TO inv_migrator`);
    }
  } finally {
    await client.end();
  }
}

async function start() {
  await ensureClusterInitialized();
  if (!isRunning()) {
    execFileSync(
      pg_ctl,
      ["-D", DATA_DIR, "-l", LOG_FILE, "-o", `-p ${PORT} -h 127.0.0.1`, "-w", "start"],
      { stdio: "inherit" },
    );
  }
  await ensureDatabasesAndRoles();
  console.log(`PostgreSQL 17.12 ready on 127.0.0.1:${PORT} (dataDir=.pgdata/dev)`);
}

function stop() {
  if (!isRunning()) {
    console.log("PostgreSQL is not running.");
    return;
  }
  execFileSync(pg_ctl, ["-D", DATA_DIR, "-m", "fast", "-w", "stop"], { stdio: "inherit" });
}

async function resetTestDb() {
  if (!isRunning()) {
    await start();
  }
  const client = new pg.Client({
    host: "127.0.0.1",
    port: PORT,
    user: SUPERUSER,
    password: SUPERPASS,
    database: "postgres",
  });
  await client.connect();
  try {
    await client.query(
      "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'ms_inventory_test' AND pid <> pg_backend_pid()",
    );
    await client.query("DROP DATABASE IF EXISTS ms_inventory_test");
    await client.query("CREATE DATABASE ms_inventory_test OWNER inv_migrator");
    console.log("Recreated isolated database ms_inventory_test");
  } finally {
    await client.end();
  }
}

const cmd = process.argv[2] ?? "status";
if (cmd === "start") {
  await start();
} else if (cmd === "serve") {
  await start();
  console.log("Keeping PostgreSQL 17.12 daemon handle alive...");
  const keepAlive = setInterval(() => {}, 60_000);
  const shutdown = () => {
    clearInterval(keepAlive);
    try {
      stop();
    } finally {
      process.exit(0);
    }
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
} else if (cmd === "stop") {
  stop();
} else if (cmd === "reset-test") {
  await resetTestDb();
} else if (cmd === "status") {
  console.log(isRunning() ? `running on 127.0.0.1:${PORT}` : "stopped");
} else {
  console.error("Usage: node scripts/pg-local.mjs <start|serve|stop|status|reset-test>");
  process.exit(1);
}
