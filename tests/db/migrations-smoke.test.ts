import { executeCommandInTx } from "@/server/commands";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createPgPool, loadMigrationFiles, runMigrations, withTenantTransaction } from "@/database";

const testDbUrl = process.env.TEST_DATABASE_URL;
const testAppDbUrl = process.env.TEST_APP_DATABASE_URL;

describe.skipIf(!testDbUrl)("isolated PostgreSQL migration & smoke integration", () => {
  it("applies migrations idempotently and passes reference smoke.sql", async () => {
    const url = new URL(testDbUrl!);
    expect(["localhost", "127.0.0.1", "postgres"]).toContain(url.hostname);
    expect(url.pathname).toMatch(/^\/ms_inventory_test(?:_00)?$/);
    expect(url.search).toBe("");
    expect(url.username).toBe("inv_migrator");
    expect(process.env.MS_ISOLATED_DB).toBe(url.pathname.slice(1));
    const pool = createPgPool({ connectionString: testDbUrl!, max: 2 });
    const client = await pool.connect();
    try {
      const blank = await client.query<{ initialized: boolean }>(
        "SELECT to_regnamespace('inv') IS NOT NULL AS initialized",
      );
      expect(
        blank.rows[0]?.initialized,
        "Use a fresh disposable database for reference smoke.sql",
      ).toBe(false);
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

  it.skipIf(!testAppDbUrl)(
    "enforces inv_app NOBYPASSRLS, two-tenant RLS isolation, immutable ledger, and reconcile.sql",
    async () => {
      const appPool = createPgPool({ connectionString: testAppDbUrl!, max: 2 });
      try {
        // 1. Verify runtime role has neither superuser nor BYPASSRLS
        const roleCheck = await appPool.query<{
          rolname: string;
          rolsuper: boolean;
          rolbypassrls: boolean;
        }>("SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user");
        expect(roleCheck.rows[0]).toEqual({
          rolname: "inv_app",
          rolsuper: false,
          rolbypassrls: false,
        });

        // 2. Direct table access to inv.principal must be denied to inv_app
        await expect(appPool.query("SELECT * FROM inv.principal LIMIT 1")).rejects.toThrow();

        // 3. Missing app.company_id yields 0 rows under FORCE RLS
        const noScope = await appPool.query("SELECT id FROM inv.company");
        expect(noScope.rows).toHaveLength(0);

        // 4. Direct registration creates two separate owners without OTP.
        const emailA = `owner-a-${randomUUID()}@example.test`;
        const emailB = `owner-b-${randomUUID()}@example.test`;
        const regA = await appPool.query<{ principal_id: string }>(
          "SELECT principal_id FROM inv.auth_register_owner_direct('Owner A', $1, 'scrypt$salt$hash', 'terms-2026-12')",
          [emailA],
        );
        const regB = await appPool.query<{ principal_id: string }>(
          "SELECT principal_id FROM inv.auth_register_owner_direct('Owner B', $1, 'scrypt$salt$hash', 'terms-2026-12')",
          [emailB],
        );
        const actorA = regA.rows[0]!.principal_id;
        const actorB = regB.rows[0]!.principal_id;
        const login = await appPool.query<{ email_verified_at: Date | null }>(
          "SELECT email_verified_at FROM inv.auth_lookup_login($1)", [emailA],
        );
        expect(login.rows[0]?.email_verified_at).not.toBeNull();

        const coA = randomUUID();
        const coB = randomUUID();
        const devA = randomUUID();
        const unitA = randomUUID();
        const itemA = randomUUID();
        const keyA = randomUUID();
        const whA = randomUUID();
        const locA = randomUUID();

        await withTenantTransaction(appPool, coA, async (c) => {
          await c.query(
            "INSERT INTO inv.company (id, owner_id, legal_name) VALUES ($1, $2, 'Company A')",
            [coA, actorA],
          );
          await c.query("INSERT INTO inv.stream (company_id) VALUES ($1)", [coA]);
          await c.query(
            "INSERT INTO inv.device (company_id, id, actor_id, epoch, label) VALUES ($1, $2, $3, 1, 'Dev A')",
            [coA, devA, actorA],
          );
          await c.query(
            "INSERT INTO inv.unit (company_id, id, symbol, places) VALUES ($1, $2, 'kg', 3)",
            [coA, unitA],
          );
          await c.query(
            "INSERT INTO inv.item (company_id, id, sku, name, kind, base_unit_id) VALUES ($1, $2, 'OIL-A', 'Oil A', 'consumable', $3)",
            [coA, itemA, unitA],
          );
          await c.query("INSERT INTO inv.item_cost (company_id, item_id) VALUES ($1, $2)", [
            coA,
            itemA,
          ]);
          await c.query(
            "INSERT INTO inv.stock_key (company_id, id, item_id, mode, code) VALUES ($1, $2, $3, 'none', '')",
            [coA, keyA, itemA],
          );
          await c.query(
            "INSERT INTO inv.warehouse (company_id, id, code, name) VALUES ($1, $2, 'MAIN', 'Main')",
            [coA, whA],
          );
          await c.query(
            "INSERT INTO inv.location (company_id, id, code, bucket, warehouse_id) VALUES ($1, $2, 'MAIN-1', 'sellable', $3)",
            [coA, locA, whA],
          );

          const cmd1 = randomUUID();
          const todayRes = await c.query<{ d: string }>(
            "SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date::text AS d",
          );
          const today = todayRes.rows[0]!.d;

          // Use the deployed posting service. The reference SQL function is private to the migration role.
          await c.query(
            "insert into inv.offline_lease(company_id,device_id,epoch,expires_at) values($1,$2,1,now()+interval '1 hour')",
            [coA, devA],
          );
          const generation = (
            await c.query("select generation from inv.stream where company_id=$1", [coA])
          ).rows[0].generation;
          const post = (id: string, qty: string, receive = false) =>
            executeCommandInTx(
              c,
              coA,
              actorA,
              devA,
              {
                id,
                type: "quick.v1",
                data: {
                  action: receive ? "other_in" : "consume",
                  itemId: itemA,
                  locationId: locA,
                  qty,
                  businessDate: today,
                  ...(receive ? { unitCost: "60" } : {}),
                },
              },
              generation,
            );
          const r1 = await post(cmd1, "10", true);
          expect(r1.status).toBe("applied");
          expect(await post(cmd1, "10", true)).toMatchObject({
            replayed: true,
            number: r1.number,
            documentId: r1.documentId,
          });
          expect((await post(randomUUID(), "3")).extra?.onHand).toBe("7.000000");
          expect(await post(randomUUID(), "15")).toMatchObject({
            status: "conflict",
            code: "NEGATIVE_STOCK",
          });
          await c.query("savepoint immutable");
          await expect(c.query("UPDATE inv.movement SET delta = 999")).rejects.toThrow();
          await c.query("rollback to savepoint immutable");
          // Reconciliation SQL returns 0 discrepant rows
          const reconcileSql = readFileSync(
            path.resolve(process.cwd(), "dev-docs/verification/reconcile.sql"),
            "utf8",
          );
          const statements = reconcileSql
            .split(";")
            .map((s) => s.trim())
            .filter((s) => s.length > 0);
          for (const stmt of statements) {
            const res = await c.query(stmt);
            expect(res.rows).toEqual([]);
          }
        });

        await withTenantTransaction(appPool, coB, async (c) => {
          await c.query(
            "INSERT INTO inv.company (id, owner_id, legal_name) VALUES ($1, $2, 'Company B')",
            [coB, actorB],
          );
          // Company B must see 0 items and 0 movements belonging to Company A
          const crossItems = await c.query("SELECT id FROM inv.item");
          expect(crossItems.rows).toHaveLength(0);
          const crossMovements = await c.query("SELECT rev FROM inv.movement");
          expect(crossMovements.rows).toHaveLength(0);
        });
      } finally {
        await appPool.end();
      }
    },
  );
});
