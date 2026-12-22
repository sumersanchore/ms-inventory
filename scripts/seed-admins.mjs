import { randomBytes, scryptSync } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import pg from "pg";

/**
 * Seeds 2 platform Super Admins (inv_staff.staff_identity) and
 * 2 Business Admins / Owners (inv.principal).
 *
 * Pass credentials via environment variables (never hardcode secrets here):
 *   MIGRATION_DATABASE_URL=...
 *   PG_SSL_MODE=require (or verify-full / disable)
 *
 *   SUPER_ADMIN_1_EMAIL=...
 *   SUPER_ADMIN_1_NAME="Super Admin 1"      (optional)
 *   SUPER_ADMIN_1_PASSWORD=...              (min 12 chars)
 *
 *   SUPER_ADMIN_2_EMAIL=...
 *   SUPER_ADMIN_2_NAME="Super Admin 2"      (optional)
 *   SUPER_ADMIN_2_PASSWORD=...              (min 12 chars)
 *
 *   ADMIN_1_EMAIL=...
 *   ADMIN_1_NAME="Business Admin 1"         (optional)
 *   ADMIN_1_PASSWORD=...                    (min 12 chars)
 *
 *   ADMIN_2_EMAIL=...
 *   ADMIN_2_NAME="Business Admin 2"         (optional)
 *   ADMIN_2_PASSWORD=...                    (min 12 chars)
 *
 * Run:
 *   node scripts/seed-admins.mjs
 */

const env = { ...process.env };
for (const file of [".env.local", ".env"]) {
  if (!existsSync(file)) continue;
  for (const [key, value] of Object.entries(parseEnv(readFileSync(file, "utf8")))) {
    env[key] ??= value;
  }
}

function requireEnv(name) {
  const value = env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function requirePassword(name) {
  const value = requireEnv(name);
  if (value.length < 12) {
    throw new Error(`${name} must be at least 12 characters.`);
  }
  return value;
}

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

async function main() {
  const connectionString = requireEnv("MIGRATION_DATABASE_URL");
  const sslMode = env.PG_SSL_MODE ?? "require";
  const ssl =
    sslMode !== "disable" ? { rejectUnauthorized: sslMode === "verify-full" } : false;

  const superAdmins = [
    {
      email: requireEnv("SUPER_ADMIN_1_EMAIL").toLowerCase(),
      name: env.SUPER_ADMIN_1_NAME?.trim() || "Super Admin 1",
      password: requirePassword("SUPER_ADMIN_1_PASSWORD"),
    },
    {
      email: requireEnv("SUPER_ADMIN_2_EMAIL").toLowerCase(),
      name: env.SUPER_ADMIN_2_NAME?.trim() || "Super Admin 2",
      password: requirePassword("SUPER_ADMIN_2_PASSWORD"),
    },
  ];

  const businessAdmins = [
    {
      email: requireEnv("ADMIN_1_EMAIL").toLowerCase(),
      name: env.ADMIN_1_NAME?.trim() || "Business Admin 1",
      password: requirePassword("ADMIN_1_PASSWORD"),
    },
    {
      email: requireEnv("ADMIN_2_EMAIL").toLowerCase(),
      name: env.ADMIN_2_NAME?.trim() || "Business Admin 2",
      password: requirePassword("ADMIN_2_PASSWORD"),
    },
  ];

  const client = new pg.Client({ connectionString, ssl });
  await client.connect();

  try {
    await client.query("BEGIN");

    for (const sa of superAdmins) {
      await client.query(
        `INSERT INTO inv_staff.staff_identity (email, display_name, role, password_hash, mfa_enabled)
         VALUES ($1, $2, 'super_admin', $3, true)
         ON CONFLICT (email) DO NOTHING`,
        [sa.email, sa.name, hashPassword(sa.password)],
      );
    }

    for (const admin of businessAdmins) {
      await client.query(
        `INSERT INTO inv.principal (auth_subject, owner_name, display_name, email, password_hash, terms_version, email_verified_at)
         VALUES ($1, $2, $3, $4, $5, 'terms-2026-12', now())
         ON CONFLICT (auth_subject) DO NOTHING`,
        [`owner:${admin.email}`, admin.name, admin.name, admin.email, hashPassword(admin.password)],
      );
    }

    await client.query("COMMIT");
    console.log(
      JSON.stringify({
        ok: true,
        superAdmins: superAdmins.map((a) => a.email),
        businessAdmins: businessAdmins.map((a) => a.email),
      }),
    );
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(
    JSON.stringify({
      ok: false,
      error: err instanceof Error ? err.message : "Seed failed",
    }),
  );
  process.exitCode = 1;
});
