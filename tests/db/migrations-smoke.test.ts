import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createPgPool, loadMigrationFiles, runMigrations } from "@/database";

const testDbUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDbUrl)("isolated PostgreSQL migration & smoke integration", () => {
  it("applies migrations idempotently and passes reference smoke.sql", async () => {
    const url = new URL(testDbUrl!);
    expect(["localhost","127.0.0.1","postgres"]).toContain(url.hostname);
    expect(url.pathname).toMatch(/^\/ms_inventory_test(?:_00)?$/);
    expect(url.search).toBe("");
    expect(url.username).toBe("inv_migrator");
    expect(process.env.MS_ISOLATED_DB).toBe(url.pathname.slice(1));
    const pool = createPgPool({ connectionString: testDbUrl!, max: 2 });
    const client = await pool.connect();
    try {
      const blank = await client.query<{ initialized: boolean }>("SELECT to_regnamespace('inv') IS NOT NULL AS initialized");
      expect(blank.rows[0]?.initialized, "Use a fresh disposable database for reference smoke.sql").toBe(false);
      const first = await runMigrations(client);
      expect(first.applied.length + first.skipped.length).toBe(loadMigrationFiles().length);

      const second = await runMigrations(client);
      expect(second.applied).toEqual([]);

      const unprotected = await client.query<{ relname: string }>(
        `SELECT c.relname FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
          JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'company_id' AND NOT a.attisdropped
          WHERE n.nspname = 'inv' AND c.relkind = 'r' AND NOT (c.relrowsecurity AND c.relforcerowsecurity)`,
      );
      expect(unprotected.rows).toEqual([]);

      const smokeSql = readFileSync(
        path.resolve(process.cwd(), "dev-docs/verification/smoke.sql"),
        "utf8",
      );
      await client.query(smokeSql);
    } finally {
      client.release();
      await pool.end();
    }
  });
});
