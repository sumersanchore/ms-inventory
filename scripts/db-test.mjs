import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import pg from "pg";
import net from "node:net";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";

const browserSuite = process.argv[2] === "e2e";

async function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        server.close(() => reject(new Error("Failed to resolve free port")));
        return;
      }
      const port = addr.port;
      server.close(() => resolve(port));
    });
  });
}

async function runWithEnv(env) {
  if (browserSuite) {
    const migrate = spawnSync(process.execPath, ["--import", "tsx", "src/database/cli.ts", "migrate"], {
      env: { ...env, MIGRATION_DATABASE_URL: env.TEST_DATABASE_URL }, stdio: "inherit",
    });
    if (migrate.status !== 0) return migrate.status ?? 1;

    const test = spawnSync(process.execPath, ["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(3)], {
      env: {
        ...env,
        DATABASE_URL: env.TEST_APP_DATABASE_URL,
        SESSION_SECRET: "disposable-browser-fixture-secret-only",
        IDENTITY_LOCAL_PREVIEW: "true",
        MS_E2E_FIXTURES: "1",
        PLAYWRIGHT_PORT: env.PLAYWRIGHT_PORT ?? String(await findFreePort()),
      },
      stdio: "inherit",
    });
    return test.status ?? 1;
  }
  const result = spawnSync(
    process.execPath,
    ["node_modules/vitest/vitest.mjs", "run", "tests/db"],
    { env, stdio: "inherit" },
  );
  return result.status ?? 1;
}

if (browserSuite && process.env.PLAYWRIGHT_BASE_URL) {
  const result = spawnSync(process.execPath, ["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(3)], { stdio: "inherit" });
  process.exitCode = result.status ?? 1;
} else if (!browserSuite && process.env.TEST_DATABASE_URL) {
  if (process.env.MS_ISOLATED_DB !== "ms_inventory_test") {
    throw new Error("Confirm isolated ms_inventory_test via MS_ISOLATED_DB=ms_inventory_test");
  }
  process.exitCode = await runWithEnv({ ...process.env, MS_TEST_DB: "1" });
} else {
  const port = await findFreePort();
  const scratch = path.resolve(".pgdata");
  mkdirSync(scratch, { recursive: true });
  const dataDir = mkdtempSync(path.join(scratch, "test-ephemeral-"));
  const superpass = "ephemeral_postgres_pass";
  const migratorPass = "ephemeral_migrator_pass";
  const appPass = "ephemeral_app_pass";

  const pgInstance = new EmbeddedPostgres({
    databaseDir: dataDir,
    port,
    user: "postgres",
    password: superpass,
    persistent: false,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    onLog: () => {},
  });

  await pgInstance.initialise();
  await pgInstance.start();

  let status = 1;
  try {
    const adminClient = new pg.Client({
      host: "127.0.0.1",
      port,
      user: "postgres",
      password: superpass,
      database: "postgres",
    });
    await adminClient.connect();
    try {
      await adminClient.query(`
        CREATE ROLE inv_migrator WITH LOGIN PASSWORD '${migratorPass}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
        CREATE ROLE inv_app WITH LOGIN PASSWORD '${appPass}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
      `);
      await adminClient.query("CREATE DATABASE ms_inventory_test OWNER inv_migrator");
    } finally {
      await adminClient.end();
    }

    status = await runWithEnv({
      ...process.env,
      MS_TEST_DB: "1",
      MS_ISOLATED_DB: "ms_inventory_test",
      PG_SSL_MODE: "disable", // Ephemeral loopback cluster has no TLS listener.
      TEST_DATABASE_URL: `postgresql://inv_migrator:${migratorPass}@127.0.0.1:${port}/ms_inventory_test`,
      TEST_APP_DATABASE_URL: `postgresql://inv_app:${appPass}@127.0.0.1:${port}/ms_inventory_test`,
    });
  } finally {
    await pgInstance.stop();
    rmSync(dataDir, { recursive: true, force: true });
  }
  process.exitCode = status;
}
