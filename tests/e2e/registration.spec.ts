import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import pg from "pg";

test("resumes registration after reload and rotates the session on verification", async ({ page, playwright, baseURL }) => {
  test.skip(process.env.MS_E2E_FIXTURES !== "1", "Requires the disposable PostgreSQL browser fixture");

  const email = `${randomUUID()}@example.test`;
  const password = "Fixture-password-2026";
  await page.goto("/auth/a01-join");
  await page.getByLabel("Owner full name").fill("Registration Fixture");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password (min 12 characters)").fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();
  const registration = await (await page.request.get("/api/v1/auth/session")).json();
  expect(registration.user.emailVerified).toBe(false);

  const originalSession = await playwright.request.newContext({ baseURL: baseURL!, storageState: await page.context().storageState() });
  try {
    await page.reload();
    await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();
    await expect(page.getByText(email, { exact: true })).toBeVisible();
    await page.goto("/app/a03-setup");
    await expect(page).toHaveURL(/\/auth\/a01-join$/);
    const cooldown = await page.request.post("/api/v1/auth/verify/resend", { data: { email } });
    expect(cooldown.status()).toBe(429);
    expect(cooldown.headers()["retry-after"]).toBe("60");
    const mismatch = await page.request.post("/api/v1/auth/verify/resend", { data: { email: "other@example.test" } });
    expect(mismatch.status()).toBe(401);

    // Advance the send timestamp in the disposable fixture without waiting in the browser.
    const db = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
    await db.connect();
    try {
      const result = await db.query(
        "UPDATE inv.email_verification SET sent_at = now() - interval '2 minutes' WHERE principal_id = $1",
        [registration.user.principalId],
      );
      expect(result.rowCount).toBe(1);
    } finally {
      await db.end();
    }

    await page.getByRole("button", { name: "Resend code", exact: true }).click();
    const preview = page.getByText("Local preview code");
    await expect(preview).toBeVisible();
    const code = (await preview.innerText()).match(/\d{6}/)?.[0];
    expect(code).toBeTruthy();
    for (const width of [360, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(page.getByLabel("6-digit code")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await page.getByLabel("6-digit code").fill("000000");
    await page.getByRole("button", { name: "Verify & continue to Business Setup" }).click();
    await expect(page.locator('[role="alert"]:not(#__next-route-announcer__)')).toContainText("invalid");
    await page.getByLabel("6-digit code").fill(code!);
    await page.getByRole("button", { name: "Verify & continue to Business Setup" }).click();
    await expect(page).toHaveURL(/\/app\/a03-setup$/);
    expect((await originalSession.get("/api/v1/auth/session")).status()).toBe(401);
    expect(await (await page.request.get("/api/v1/auth/session")).json()).toMatchObject({
      user: { principalId: registration.user.principalId, emailVerified: true },
    });

    await page.getByLabel("Legal business name").fill("Registration Fixture Workshop");
    await page.getByLabel("Registered address").fill("Fixture Industrial Estate");
    await page.getByLabel("PIN code").fill("411001");
    await page.getByLabel("Tax registration").selectOption("unregistered");
    await page.getByLabel("Warehouse code").fill("A01-ROLLBACK-FIXTURE");
    const save = page.getByRole("button", { name: "Save company" });
    const fixtureDb = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
    await fixtureDb.connect();
    try {
      await fixtureDb.query(
        "ALTER TABLE inv.warehouse ADD CONSTRAINT fixture_a01_provision_failure CHECK (code <> 'A01-ROLLBACK-FIXTURE')",
      );
      try {
        const failedResponse = page.waitForResponse((res) => res.url().endsWith("/onboarding/company"));
        await save.click();
        expect((await failedResponse).status()).toBe(409);
        await expect(page.locator('[role="alert"]:not(#__next-route-announcer__)')).toContainText("integrity rule");
        await expect(page.getByLabel("Legal business name")).toHaveValue("Registration Fixture Workshop");
        const company = await fixtureDb.query("SELECT id FROM inv.company WHERE owner_id = $1", [registration.user.principalId]);
        expect(company.rows).toHaveLength(0);
      } finally {
        await fixtureDb.query("ALTER TABLE inv.warehouse DROP CONSTRAINT fixture_a01_provision_failure");
      }
    } finally {
      await fixtureDb.end();
    }

    const setupId = await page.evaluate(() => sessionStorage.getItem("ms_inv_setup_id"));
    expect(setupId).toBeTruthy();
    await page.getByLabel("Warehouse code").fill("MAIN");
    const successfulResponse = page.waitForResponse((res) => res.url().endsWith("/onboarding/company"));
    await save.click();
    const saved = await successfulResponse;
    expect(saved.status()).toBe(201);
    expect(saved.request().postDataJSON()).toMatchObject({ setupId });
    const { companyId, warehouseId } = await saved.json();
    const replay = await page.request.post("/api/v1/onboarding/company", { data: saved.request().postDataJSON() });
    expect(await replay.json()).toMatchObject({ companyId, warehouseId, replayed: true });
    await expect(page).toHaveURL(/\/app\/a04-checklist$/);
    const importTask = page.getByRole("listitem").filter({ hasText: "Import a spreadsheet" });
    await importTask.getByRole("button", { name: /Skip/ }).click();
    await expect(importTask.getByRole("button", { name: /Restore/ })).toBeVisible();
    await page.reload();
    await expect(importTask.getByRole("button", { name: /Restore/ })).toBeVisible();
    await page.getByRole("link", { name: "Go to Dashboard" }).click();
    await expect(page.getByRole("dialog", { name: "Step-by-step setup guide" })).toBeVisible();
    await page.getByRole("button", { name: "Close setup guide" }).click();
    await expect(page.getByRole("link", { name: "Setup checklist", exact: true }).first()).toBeVisible();
    await page.getByRole("link", { name: "Receive purchase", exact: true }).first().click();
    await expect(page).toHaveURL(/\/app\/p02-receive$/);
  } finally {
    await originalSession.dispose();
  }
});
