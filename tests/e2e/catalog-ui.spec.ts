import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { provision } from "./provision";
test.skip(process.env.MS_E2E_FIXTURES !== "1", "Disposable browser fixture only");
test("M01–M12 render at 360, 1024 and 1440 and support a reviewed spreadsheet opening", async ({
  page,
}) => {
  test.setTimeout(120000);
  await provision(page.request, "Browser fixture");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const path of "m01-item m02-rates m03-variants m04-taxonomy m05-attributes m06-units m07-locations m08-parties m09-prices m10-people m11-import m12-opening".split(
    " ",
  )) {
    await page.goto("/app/" + path);
    await expect(page.locator("main fieldset").first(), path).toBeVisible();
    await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
    for (const width of [360, 1024, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        path + " overflow",
      ).toBeLessThanOrEqual(width + 1);
    }
  }
  expect(errors).toEqual([]);
  await page.goto("/app/m11-import");
  const upload = async (csv: string) => {
    await page
      .locator("input[type=file]")
      .setInputFiles({ name: "catalog.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await page.getByRole("button", { name: "Validate rows" }).click();
    await expect(page.getByRole("button", { name: "Import valid batch" })).toBeVisible();
  };
  await upload("sku,name,unit\nR1,Steel rod,kg");
  await page.getByRole("button", { name: "Import valid batch" }).click();
  await expect(page.getByText("Saved on server")).toBeVisible();
  await page.goto("/app/m06-units");
  await page.locator("select[name=item]").selectOption({ index: 1 });
  await page.context().setOffline(true);
  await expect(page.getByRole("button", { name: "Save conversion" })).toBeDisabled();
  await page.context().setOffline(false);
  await page.locator("select[name=unitId]").selectOption({ label: "pcs" });
  await page.locator("input[name=factor]").fill("14.8");
  await page.getByRole("button", { name: "Save conversion" }).click();
  await expect(page.getByText("Saved on server")).toBeVisible();
  await page.goto("/app/m11-import");
  await page.locator("select[name=entity]").selectOption("openings");
  await upload("sku,location,unit,qty,unitCost\nR1,MAIN-SELLABLE,pcs,100,60");
  await expect(page.getByText(/1480.*88,800/)).toBeVisible();
  await page.getByRole("checkbox").check();
  let lost = false;
  await page.route("**/api/v1/imports", async (route) => {
    if (lost) return route.continue();
    const response = await route.fetch();
    expect(response.status()).toBe(201);
    lost = true;
    await route.abort("failed");
  });
  await page.getByRole("button", { name: "Import valid batch" }).click();
  await expect(page.locator("main").getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "Import valid batch" }).click();
  await expect(page.getByText(/On hand 1480/)).toBeVisible();
  await page.goto("/app/m12-opening");
  await expect(page.getByText("1480.000000", { exact: true })).toBeVisible();
});
test("M01 encrypted provisional item collision keeps captured weight and relinks once", async ({
  page,
  playwright,
  baseURL,
}) => {
  test.setTimeout(90000);
  await provision(page.request, "Offline catalog fixture");
  await page.goto("/app/m01-item");
  const other = await playwright.request.newContext({
    baseURL: baseURL!,
    storageState: await page.context().storageState(),
  });
  try {
    await page.getByRole("button", { name: "Open Sync Centre" }).click();
    const drawer = page.getByRole("dialog", { name: "Sync Centre" });
    await drawer.getByRole("checkbox").check();
    await drawer.getByRole("button", { name: "Enable offline entry" }).click();
    await expect(drawer.getByText(/Ready offline.*rev/).first()).toBeVisible({ timeout: 15000 });
    await drawer.getByRole("button", { name: "Close sync centre" }).click();
    await page.context().setOffline(true);
    await page.locator("input[name=name]").fill("Coil lot");
    await page.locator("input[name=sku]").fill("COIL");
    const [kg] = await page.locator("select[name=baseUnitId]").selectOption({ label: "kg" });
    await page.getByRole("button", { name: "Save item" }).click();
    await expect(page.getByText(/Saved locally/)).toBeVisible();
    await page.locator("input[name=qty]").fill("12.345");
    await page.locator("input[name=unitCost]").fill("60");
    await page.locator("select[name=locationId]").selectOption({ index: 1 });
    await page.getByRole("button", { name: "Queue dependent receipt" }).click();
    await expect(page.getByText(/12.345 ×/)).toBeVisible();
    const result = await other.post("/api/v1/masters/items", {
      headers: { "Idempotency-Key": randomUUID() },
      data: { sku: "coil", name: "Coil confirmed", baseUnitId: kg },
    });
    expect(result.status(), await result.text()).toBe(201);
    await page.context().setOffline(false);
    const relink = page.getByRole("button", { name: /Relink to coil/ });
    await expect(relink).toBeEnabled({ timeout: 15000 });
    expect((await (await other.get("/api/v1/masters/items")).json()).items[0].owned_qty).toBe(
      "0.000000",
    );
    await relink.click();
    await expect
      .poll(
        async () => (await (await other.get("/api/v1/masters/items")).json()).items[0].owned_qty,
      )
      .toBe("12.345000");
    await page.reload();
    await expect(page.getByText(/Retained original/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Relink/ })).toHaveCount(0);
  } finally {
    await other.dispose();
  }
});
