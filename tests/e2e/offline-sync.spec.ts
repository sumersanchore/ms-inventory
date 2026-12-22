import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("enrolls device, creates baseline snapshot, queues offline A06 entry in encrypted IDB, and syncs on reconnect", async ({
  page,
}) => {
  test.skip(process.env.MS_E2E_FIXTURES !== "1", "Requires isolated PostgreSQL browser fixture");

  const email = `${randomUUID()}@example.test`;
  const password = "Fixture-password-2026";
  const reg = await page.request.post("/api/v1/auth/register", {
    data: { name: "Offline Sync Owner", email, password, terms: true },
  });
  expect(reg.status()).toBe(201);
  const { verificationCodePreview, emailVerified } = await reg.json();
  if (!emailVerified) {
    expect((await page.request.post("/api/v1/auth/verify", { data: { code: verificationCodePreview } })).ok()).toBe(true);
  }

  const setup = await page.request.post("/api/v1/onboarding/company", {
    data: {
      setupId: randomUUID(),
      legalName: "Offline Sync Works",
      stateCode: "KA",
      address: "12 Industrial Layout",
      pinCode: "560001",
      taxStatus: "unregistered",
    },
  });
  expect(setup.status()).toBe(201);

  const boot = await (await page.request.get("/api/v1/meta/bootstrap")).json();
  const kgUnit = boot.units.find((u: { symbol: string }) => u.symbol === "kg");
  expect(kgUnit).toBeDefined();

  // Create consumable item for quick.v1
  const itemRes = await page.request.post("/api/v1/masters/items", {
    headers: { "Idempotency-Key": randomUUID() },
    data: {
      sku: "CONS-OIL-01",
      name: "Cutting Oil",
      kind: "consumable",
      baseUnitId: kgUnit.id,
      tracking: "none",
    },
  });
  expect(itemRes.status()).toBe(201);

  await page.goto("/app/a06-quick");
  await expect(page.getByRole("heading", { name: "Quick entry" })).toBeVisible();

  // Open Sync Centre and enroll browser device + baseline snapshot
  await page.getByRole("button", { name: "Open Sync Centre" }).click();
  await expect(page.getByRole("dialog", { name: "Sync Centre" })).toBeVisible();
  await page.getByLabel("Device label").fill("Shop Floor Tablet");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Enable offline entry" }).click();
  await expect(page.getByText(/Ready offline · rev/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Close sync centre" }).click();

  // Disconnect network and save entry into encrypted IndexedDB outbox
  await page.context().setOffline(true);
  await page.getByPlaceholder("10").fill("5");
  await page.getByPlaceholder("60.00").fill("120");
  await page.getByPlaceholder("Found stock / sample receipt").fill("Offline drum receipt");
  await page.getByRole("button", { name: "Save on device" }).click();

  await expect(page.getByText(/Saved on device: TEMP-/)).toBeVisible({ timeout: 10_000 });

  // Verify Sync Centre shows 1 pending encrypted command
  await page.getByRole("button", { name: "Open Sync Centre" }).click();
  await expect(page.getByText("1").first()).toBeVisible();
  await page.getByRole("button", { name: "Close sync centre" }).click();

  // Reconnect and sync via Sync Centre
  await page.context().setOffline(false);
  await page.getByRole("button", { name: "Open Sync Centre" }).click();
  await page.getByRole("button", { name: "Sync now" }).click();
  await expect(page.getByText(/Confirmed: OTHER[-_]IN\//)).toBeVisible({ timeout: 15_000 });
});
