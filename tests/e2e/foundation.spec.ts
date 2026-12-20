import { readFileSync } from "node:fs";
import pg from "pg";
import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";

import { provision } from "./provision"

test("serves public, sign-in, health, staff and offline on one origin", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Industrial inventory management");
  await page.goto("/app");
  await expect(page).toHaveURL(/\/auth\/a02-access$/);

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in to your workspace" })).toBeVisible();
  const staff = await page.goto("/staff");
  expect(staff?.headers()["cache-control"]).toContain("no-store");
  await expect(page.getByRole("heading", { name: "Isolated Staff Console" })).toBeVisible();

  const health = await page.request.get("/api/v1/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toMatchObject({ status: "ok" });

  await page.goto("/offline");
  await expect(page.getByRole("heading", { name: "You are currently offline" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 15_000 }).toBe(true);

  await page.context().setOffline(true);
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "You are currently offline" })).toBeVisible();
  expect(await page.evaluate(async () => {
    const entries = (await Promise.all((await caches.keys()).map(async (name) => (await caches.open(name)).keys()))).flat();
    return entries.every((request) => !/^\/(api|staff|app)(\/|$)/.test(new URL(request.url).pathname));
  })).toBe(true);
});

test("uses restricted runtime grants for setup, sign-in, two companies and two devices", async ({ page, playwright, baseURL }) => {
  test.skip(process.env.MS_E2E_FIXTURES !== "1", "Requires the disposable PostgreSQL browser fixture");
  expect(await (await page.request.get("/api/v1/ready")).json()).toMatchObject({ status: "ready", migrations: "ready" });
  const first = await provision(page.request, "First Fixture Workshop");
  const other = await playwright.request.newContext({ baseURL: baseURL! });
  try {
    const second = await provision(other, "Second Fixture Workshop");
    expect(second.companyId).not.toBe(first.companyId);
    const enroll = async (api: APIRequestContext, label: string) => {
      const response = await api.post("/api/v1/devices", { data: { label, consent: true } });
      expect(response.status(), await response.text()).toBe(201);
      return (await response.json()).device.id as string;
    };
    const one = await enroll(page.request, "Workshop laptop");
    const two = await enroll(page.request, "Workshop phone");
    expect(one).not.toBe(two);
    const hello = await page.request.get("/api/v1/sync/hello");
    expect(hello.status()).toBe(200);
    const { generation } = await hello.json();
    const foreign = await other.post("/api/v1/sync/push", { data: {
      deviceId: one, generation, commands: [{ id: randomUUID(), type: "item.create.v1", dependsOn: [], data: {} }],
    } });
    expect(await foreign.json()).toMatchObject({ results: [{ status: "rejected", code: "DEVICE_DENIED" }] });

    const firstMeta = await page.request.get("/api/v1/meta/bootstrap");
    expect(firstMeta.status(), await firstMeta.text()).toBe(200);
    expect(await firstMeta.json()).toMatchObject({ companyId: first.companyId, warehouses: [{ id: first.warehouseId, is_default: true }] });
    const secondMeta = await other.get("/api/v1/meta/bootstrap");
    expect(await secondMeta.json()).toMatchObject({ companyId: second.companyId, warehouses: [{ id: second.warehouseId }] });

    const bootstrap = await firstMeta.json();
    const unit = bootstrap.units.find((row: { symbol: string }) => row.symbol === "kg");
    const sellable = bootstrap.locations.find((row: { bucket: string }) => row.bucket === "sellable");
    const createItem = await page.request.post("/api/v1/masters/items", { headers: { "Idempotency-Key": randomUUID() }, data: {
      sku: "FIXTURE-ROD", name: "Fixture Rod", kind: "consumable", baseUnitId: unit.id,
    } });
    expect(createItem.status(), await createItem.text()).toBe(201);
    const { id: itemId } = await createItem.json();
    expect(itemId).toBeTruthy();

    const id = randomUUID();
    const receipt = { id, data: {
      action: "other_in", itemId, locationId: sellable.id, qty: "1", unitCost: "60", reason: "E2E stock receipt",
    } };
    const post = await page.request.post("/api/v1/stock/quick", { data: receipt });
    expect(post.status(), await post.text()).toBe(200);
    const posted = await post.json();
    const replay = await page.request.post("/api/v1/sync/push", { data: {
      deviceId: one, generation, commands: [{ ...receipt, type: "quick.v1", dependsOn: [] }],
    } });
    expect(await replay.json()).toMatchObject({
      results: [{ status: "applied", replayed: true, documentId: posted.documentId, number: posted.number }],
    });
    expect((await other.get(`/api/v1/sync/receipts/${id}`)).status()).toBe(404);

    const issues = await Promise.all([one, two].map(async (deviceId) => {
      const res = await page.request.post("/api/v1/sync/push", { data: {
        deviceId, generation, commands: [{
          id: randomUUID(), type: "stock.issue.v1", dependsOn: [id],
          data: { itemId, locationId: sellable.id, qty: "1", reason: "Concurrent last unit" },
        }],
      } });
      return (await res.json()).results[0].status;
    }));
    expect(issues.sort()).toEqual(["applied", "conflict"]);
    const revoke = await page.request.post(`/api/v1/devices/${two}/revoke`, { data: { reason: "End test enrollment" } });
    expect(revoke.status(), await revoke.text()).toBe(200);
    const revoked = await page.request.post("/api/v1/sync/push", { data: {
      deviceId: two, generation, commands: [{ ...receipt, type: "quick.v1", dependsOn: [] }],
    } });
    expect(await revoked.json()).toMatchObject({ results: [{ status: "rejected", code: "DEVICE_DENIED" }] });

    const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    try {
      await db.query("BEGIN READ ONLY");
      await db.query("SELECT set_config('app.company_id', $1, true)", [first.companyId]);
      const movements = await db.query("SELECT count(*)::int AS count FROM inv.movement");
      expect(movements.rows).toEqual([{ count: 2 }]);
      const reconciliation = await db.query(readFileSync("dev-docs/verification/reconcile.sql", "utf8"));
      expect(Array.isArray(reconciliation)).toBe(true);
      expect((reconciliation as unknown as { rows: unknown[] }[]).map((query) => query.rows)).toEqual([[], []]);
      await db.query("ROLLBACK");
      const unscoped = await db.query("SELECT count(*)::int AS count FROM inv.movement");
      expect(unscoped.rows).toEqual([{ count: 0 }]);
    } finally {
      await db.end();
    }

    const checklist = await page.request.get("/api/v1/onboarding/checklist");
    expect(checklist.status(), await checklist.text()).toBe(200);
    const { version } = await checklist.json();
    const skip = await page.request.patch("/api/v1/onboarding/checklist", { data: { skipTask: "opening", version } });
    expect(skip.status(), await skip.text()).toBe(200);
    const stale = await page.request.patch("/api/v1/onboarding/checklist", { data: { unskipTask: "opening", version } });
    expect(stale.status(), await stale.text()).toBe(409);
    expect(await (await page.request.get("/api/v1/onboarding/checklist")).json()).toMatchObject({
      tasks: expect.arrayContaining([expect.objectContaining({ key: "opening", skipped: true })]),
    });

    await page.request.delete("/api/v1/auth/session");
    await page.goto("/login");
    await page.getByLabel("Email").fill(first.login.email);
    await page.getByLabel("Password", { exact: true }).fill(first.login.password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/app\/a05-overview$/);
    for (const width of [1440, 1024, 360]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(page.getByRole("heading", { name: "Home", exact: true })).toBeVisible();
    }
    const closeGuide = page.getByRole("button", { name: "Close setup guide" });
    if (await closeGuide.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await closeGuide.click();
    }
    const homeLink = page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Home" });
    await expect(homeLink).toBeVisible();
    expect((await homeLink.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await page.getByRole("link", { name: "Receive purchase", exact: true }).first().click();
    await expect(page).toHaveURL(/\/app\/p02-receive$/);
  } finally {
    await other.dispose();
  }
});



