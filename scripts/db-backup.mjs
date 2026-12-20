import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";

if (!process.env.BACKUP_DATABASE_URL) throw new Error("Configure BACKUP_DATABASE_URL with a dedicated backup role.");
const url = new URL(process.env.BACKUP_DATABASE_URL);
if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname || !url.pathname.slice(1)) {
  throw new Error("BACKUP_DATABASE_URL must identify a PostgreSQL database.");
}

const backupDir = path.resolve(".backups");
mkdirSync(backupDir, { recursive: true, mode: 0o700 });
const archive = path.join(backupDir, `ms-inventory-${new Date().toISOString().replaceAll(":", "-")}-${process.pid}.dump`);
const env = { ...process.env, PGPASSWORD: decodeURIComponent(url.password) };
url.password = "";
delete env.BACKUP_DATABASE_URL;
delete env.MIGRATION_DATABASE_URL;
delete env.DATABASE_URL;

try {
  execFileSync(process.env.PG_DUMP_PATH ?? "pg_dump",
    ["--no-password", "--format=custom", "--file", archive, "--dbname", url.toString()],
    { env, stdio: ["ignore", "ignore", "ignore"] });
} catch {
  throw new Error("pg_dump failed. Check the executable, connectivity, and backup-role privileges. Any partial archive must be discarded.");
}
console.log(`Backup written to ${archive}`);
