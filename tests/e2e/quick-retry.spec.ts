import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { provision } from "./provision";

test("quick entry keeps its command ID after a lost acknowledgement and reconnect", async ({ page }) => {
  test.skip(process.env.MS_E2E_FIXTURES !== "1", "Requires the disposable PostgreSQL browser fixture");

  await provision(page.request, "Quick Retry Fixture");
  const meta = await (await page.request.get("/api/v1/meta/bootstrap")).json();
  const unit = meta.units.find((row: { symbol: string }) => row.symbol === "kg");
  const response = await page.request.post("/api/v1/masters/items", {
    headers: { "Idempotency-Key": randomUUID() },
    data: { sku: "QUICK-RETRY", name: "Quick Retry Item", kind: "consumable", baseUnitId: unit.id },
  });
  expect(response.status()).toBe(201);
  const { id } = await response.json();

  await page.goto("/app/a06-quick");
  await expect(page.getByText("Quick Retry Item (QUICK-RETRY) [kg]")).toBeAttached();
  await page.getByLabel("Item").selectOption(id);
  await page.getByLabel("Quantity").fill("1");
  await page.getByLabel("Unit cost").fill("60");
  await page.getByLabel("Reason / reference").fill("Quick retry fixture");

  const sentIds: string[] = [];
  await page.route("**/api/v1/stock/quick", async (route) => {
    const sent = route.request().postDataJSON() as { id: string };
    sentIds.push(sent.id);
    const posted = await route.fetch();
    expect(posted.status()).toBe(200);
    if (sentIds.length === 1) {
      await route.abort("connectionreset");
    } else {
      expect(await posted.json()).toMatchObject({ replayed: true, status: "applied" });
      await route.fulfill({ response: posted });
    }
  });

  const post = page.getByRole("button", { name: "Review & post" });
  await post.click();
  await expect(page.getByText("Posting response unavailable", { exact: true })).toBeVisible();
  await page.context().setOffline(true);
  await page.getByRole("button", { name: "Save on device" }).click();
  await expect(page.getByText("Reconnect to check the original posting", { exact: true })).toBeVisible();
  await page.context().setOffline(false);
  await post.click();
  await expect(page.getByText(/^Confirmed:/)).toBeVisible();
  expect(sentIds).toHaveLength(2);
  expect(sentIds[1]).toBe(sentIds[0]);
});
