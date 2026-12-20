import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { spawn } from "node:child_process";
import path from "node:path";

const [task, ...args] = process.argv.slice(2);
const isDb = task?.startsWith("db:");
const isTestDb = task === "test:db";
const env = { ...process.env };
const allowed = /^(DATABASE_URL|MIGRATION_DATABASE_URL|BACKUP_DATABASE_URL|PG_DUMP_PATH|MS_ISOLATED_DB|MS_RELEASE_DB|TEST_DATABASE_URL|TEST_APP_DATABASE_URL|SESSION_SECRET|PG[A-Z_]+|APP_ORIGIN|NEXT_PUBLIC_APP_ORIGIN|LOG_LEVEL|JOB_POLLER_ENABLED|JOB_POLLER_INTERVAL_MS|APP_VERSION|PORT|HOSTNAME|IDENTITY_[A-Z_]+|STAFF_COOKIE_NAME)$/;

for (const file of [".env.local", ".env"]) {
  if (!existsSync(file)) continue;
  for (const [key, value] of Object.entries(parseEnv(readFileSync(file, "utf8")))) {
    if (allowed.test(key)) env[key] ??= value;
  }
}

if (!isDb) delete env.MIGRATION_DATABASE_URL;
if (task !== "db:backup") delete env.BACKUP_DATABASE_URL;
if (!isTestDb || process.env.MS_DB_TEST_EXTERNAL !== "1") {
  delete env.TEST_DATABASE_URL;
  delete env.TEST_APP_DATABASE_URL;
}
for (const key of ["POSTGRES_PASSWORD", "INV_APP_PASSWORD", "INV_MIGRATOR_PASSWORD"]) {
  delete env[key];
}

let cwd = process.cwd();
let command;
switch (task) {
  case "dev":
    command = ["node_modules/next/dist/bin/next", "dev", "--hostname", env.HOSTNAME ?? "127.0.0.1",
      "--port", env.PORT ?? "3000", ...args];
    break;
  case "start": {
    const portFlag = args.indexOf("--port");
    env.PORT = (portFlag >= 0 ? args[portFlag + 1] : env.PORT) ?? "3000";
    env.HOSTNAME = env.APP_BIND_HOST ?? "127.0.0.1";
    cwd = path.resolve(".next/standalone");
    if (!existsSync(path.join(cwd, "server.js"))) {
      throw new Error("Run npm run build before starting the production server.");
    }
    command = ["server.js"];
    break;
  }
  case "test:db":
    command = ["scripts/db-test.mjs", ...args];
    break;
  case "db:backup":
    command = ["scripts/db-backup.mjs", ...args];
    break;
  case "db:setup":
  case "db:migrate":
  case "db:status":
  case "db:seed":
    command = ["--import", "tsx", "src/database/cli.ts", task.slice(3), ...args];
    break;
  default:
    throw new Error("Unknown root application task.");
}

const child = spawn(process.execPath, command, { cwd, env, stdio: "inherit" });
child.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.on("exit", (code) => { process.exitCode = code ?? 1; });
function forwardSignal(signal) {
  if (!child.killed) child.kill(signal);
}
process.on("SIGINT", () => forwardSignal("SIGINT"));
process.on("SIGTERM", () => forwardSignal("SIGTERM"));


