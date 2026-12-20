import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { provision } from "./provision";

const OWNER_GROUP_1: { id: string; path: string }[] = [
  // Phase 01 (4) + Phase 02 (12) + Phase 03 (10) = 26
  { id: "A03", path: "/app/a03-setup" },
  { id: "A04", path: "/app/a04-checklist" },
  { id: "A05", path: "/app/a05-overview" },
  { id: "A06", path: "/app/a06-quick" },
  { id: "M01", path: "/app/m01-item" },
  { id: "M02", path: "/app/m02-rates" },
  { id: "M03", path: "/app/m03-variants" },
  { id: "M04", path: "/app/m04-taxonomy" },
  { id: "M05", path: "/app/m05-attributes" },
  { id: "M06", path: "/app/m06-units" },
  { id: "M07", path: "/app/m07-locations" },
  { id: "M08", path: "/app/m08-parties" },
  { id: "M09", path: "/app/m09-prices" },
  { id: "M10", path: "/app/m10-people" },
  { id: "M11", path: "/app/m11-import" },
  { id: "M12", path: "/app/m12-opening" },
  { id: "I01", path: "/app/i01-balances" },
  { id: "I02", path: "/app/i02-history" },
  { id: "I03", path: "/app/i03-receipt" },
  { id: "I04", path: "/app/i04-issue" },
  { id: "I05", path: "/app/i05-transfer" },
  { id: "I06", path: "/app/i06-adjust" },
  { id: "I07", path: "/app/i07-count" },
  { id: "I08", path: "/app/i08-trace" },
  { id: "I09", path: "/app/i09-reorder" },
  { id: "I10", path: "/app/i10-labels" },
];

const OWNER_GROUP_2: { id: string; path: string }[] = [
  // Phase 04 (6) + Phase 05 (8) + Phase 06 (3) + Phase 07 (6) = 23
  { id: "P01", path: "/app/p01-order" },
  { id: "P02", path: "/app/p02-receive" },
  { id: "P03", path: "/app/p03-inspect" },
  { id: "P04", path: "/app/p04-bill" },
  { id: "P05", path: "/app/p05-return" },
  { id: "P06", path: "/app/p06-credit" },
  { id: "S01", path: "/app/s01-quote" },
  { id: "S02", path: "/app/s02-order" },
  { id: "S03", path: "/app/s03-shortage" },
  { id: "S04", path: "/app/s04-pack" },
  { id: "S05", path: "/app/s05-dispatch" },
  { id: "S06", path: "/app/s06-invoice" },
  { id: "S07", path: "/app/s07-return" },
  { id: "S08", path: "/app/s08-credit" },
  { id: "F01", path: "/app/f01-settlement" },
  { id: "F02", path: "/app/f02-expense" },
  { id: "F03", path: "/app/f03-statement" },
  { id: "W01", path: "/app/w01-recipe" },
  { id: "W02", path: "/app/w02-work-order" },
  { id: "W03", path: "/app/w03-issue" },
  { id: "W04", path: "/app/w04-consume" },
  { id: "W05", path: "/app/w05-output" },
  { id: "W06", path: "/app/w06-close" },
];

const OWNER_GROUP_3: { id: string; path: string }[] = [
  // Phase 08 (7) + Phase 09 (6) + Phase 10 owner (9) = 22
  { id: "J01", path: "/app/j01-outward" },
  { id: "J02", path: "/app/j02-inward" },
  { id: "J03", path: "/app/j03-settlement" },
  { id: "T01", path: "/app/t01-assets" },
  { id: "T02", path: "/app/t02-checkout" },
  { id: "T03", path: "/app/t03-checkin" },
  { id: "T04", path: "/app/t04-service" },
  { id: "R01", path: "/app/r01-reports" },
  { id: "R02", path: "/app/r02-value" },
  { id: "R03", path: "/app/r03-demand" },
  { id: "R04", path: "/app/r04-margin" },
  { id: "R05", path: "/app/r05-factory" },
  { id: "R06", path: "/app/r06-exceptions" },
  { id: "C01", path: "/app/c01-alerts" },
  { id: "C02", path: "/app/c02-rules" },
  { id: "C03", path: "/app/c03-tax" },
  { id: "C04", path: "/app/c04-templates" },
  { id: "C05", path: "/app/c05-preferences" },
  { id: "C06", path: "/app/c06-security" },
  { id: "C07", path: "/app/c07-checkout" },
  { id: "C08", path: "/app/c08-audit" },
  { id: "C09", path: "/app/c09-help" },
];

const PUBLIC_AND_AUTH_SCREENS = [
  { id: "HOME", path: "/" },
  { id: "A01", path: "/auth/a01-join" },
  { id: "A02", path: "/auth/a02-access" },
  { id: "LOGIN", path: "/login" },
  { id: "OFFLINE", path: "/offline" },
  { id: "STAFF", path: "/staff" },
];

const STAFF_SCREENS = [
  { id: "O01", path: "/staff/o01-companies" },
  { id: "O02", path: "/staff/o02-billing" },
  { id: "O03", path: "/staff/o03-coupons" },
  { id: "O04", path: "/staff/o04-support" },
  { id: "O05", path: "/staff/o05-operations" },
];

async function seedOwner(page: Page, label: string) {
  const tenant = await provision(page.request, label);
  const boot = await (await page.request.get("/api/v1/meta/bootstrap")).json();
  const kgUnit = boot.units.find((u: { symbol: string }) => u.symbol === "kg") ?? boot.units[0];
  const nosUnit = boot.units.find((u: { symbol: string }) => u.symbol === "nos") ?? kgUnit;

  const itemRes = await page.request.post("/api/v1/masters/items", {
    headers: { "Idempotency-Key": randomUUID() },
    data: { sku: "AUD-RM-1", name: "Audit Steel Coil", kind: "raw_material", baseUnitId: kgUnit.id, tracking: "none" },
  });
  expect(itemRes.status()).toBe(201);
  const itemId = (await itemRes.json()).id as string;

  await page.request.post("/api/v1/masters/items", {
    headers: { "Idempotency-Key": randomUUID() },
    data: { sku: "AUD-TL-1", name: "Audit Micrometer", kind: "tool", baseUnitId: nosUnit.id, tracking: "serial" },
  });
  await page.request.post("/api/v1/masters/parties", {
    headers: { "Idempotency-Key": randomUUID() },
    data: { name: "Audit Supplier", customer: false, supplier: true, gstStatus: "unregistered" },
  });
  await page.request.post("/api/v1/masters/parties", {
    headers: { "Idempotency-Key": randomUUID() },
    data: { name: "Audit Customer", customer: true, supplier: false, gstStatus: "unregistered" },
  });
  await page.request.post("/api/v1/masters/employees", {
    headers: { "Idempotency-Key": randomUUID() },
    data: { code: "AUD-E1", name: "Audit Worker", department: "QA", active: true },
  });
  const sellable = boot.locations.find((l: { bucket: string }) => l.bucket === "sellable");
  if (sellable) {
    await page.request.post("/api/v1/stock/quick", {
      data: {
        id: randomUUID(),
        data: { action: "other_in", itemId, locationId: sellable.id, qty: "10", unitCost: "50", reason: "Seed" },
      },
    });
  }
  expect(tenant.companyId).toBeTruthy();
}

function attachMonitors(page: Page, state: { current: string; allowStaff503: boolean }, issues: string[]) {
  page.on("pageerror", (err) => issues.push(`[${state.current}] pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (state.allowStaff503 && text.includes("503")) return;
      issues.push(`[${state.current}] console.error: ${text}`);
    }
  });
  page.on("response", (res) => {
    if (res.status() >= 400) {
      if (state.allowStaff503 && res.url().includes("/api/v1/staff") && res.status() === 503) return;
      issues.push(`[${state.current}] HTTP ${res.status()}: ${res.url()}`);
    }
  });
  page.on("requestfailed", (req) => {
    const errText = req.failure()?.errorText ?? "failed";
    if (errText === "net::ERR_ABORTED") return;
    issues.push(`[${state.current}] requestfailed (${errText}): ${req.url()}`);
  });
}

async function auditScreenList(
  page: Page,
  screens: { id: string; path: string }[],
  state: { current: string; allowStaff503: boolean },
  issues: string[],
  staffMode = false,
) {
  for (const screen of screens) {
    state.current = `${screen.id} ${screen.path}`;
    await page.setViewportSize({ width: 1440, height: 900 });
    const res = await page.goto(screen.path, { waitUntil: "load", timeout: 20_000 });
    await page.waitForLoadState("networkidle", { timeout: 4_000 }).catch(() => {});
    if (!res || res.status() >= 400) {
      issues.push(`[${state.current}] document status ${res?.status() ?? "null"}`);
      continue;
    }
    const bodyText = await page.locator("body").innerText();
    if (/NEXT_HTTP_ERROR_FALLBACK|Application error:|This page could not be found|Unhandled Runtime Error/i.test(bodyText)) {
      issues.push(`[${state.current}] error fallback rendered`);
    }
    if (staffMode) {
      if (!/Isolated Staff MFA session required/i.test(bodyText)) {
        issues.push(`[${state.current}] expected fail-closed staff MFA banner`);
      }
    } else {
      const h1 = page.locator("h1").first();
      if ((await h1.count()) === 0 || !(await h1.isVisible())) {
        issues.push(`[${state.current}] missing visible <h1>`);
      }
    }
    const overflow1440 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    if (overflow1440) issues.push(`[${state.current}] horizontal overflow at 1440px`);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.waitForTimeout(30);
    const overflow360 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    if (overflow360) issues.push(`[${state.current}] horizontal overflow at 360px`);
  }
}

test.describe("78-screen audit", () => {
  test.skip(process.env.MS_E2E_FIXTURES !== "1", "Requires isolated PostgreSQL browser fixture");

  test("public, auth, offline, and staff screens (A01-A02, O01-O05)", async ({ page }) => {
    test.setTimeout(90_000);
    const issues: string[] = [];
    const state = { current: "", allowStaff503: false };
    attachMonitors(page, state, issues);
    await auditScreenList(page, PUBLIC_AND_AUTH_SCREENS, state, issues, false);
    state.allowStaff503 = true;
    await auditScreenList(page, STAFF_SCREENS, state, issues, true);
    expect(issues, `Public/Staff audit issues:\n${issues.join("\n")}`).toEqual([]);
  });

  test("owner screens group 1 (A03-A06, M01-M12, I01-I10) and shell interactions", async ({ page }) => {
    test.setTimeout(120_000);
    const issues: string[] = [];
    const state = { current: "", allowStaff503: false };
    attachMonitors(page, state, issues);
    await seedOwner(page, "Audit Group 1 Co");
    await auditScreenList(page, OWNER_GROUP_1, state, issues);

    state.current = "SHELL-INTERACTIONS";
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/app/a05-overview", { waitUntil: "load" });
    await page.waitForLoadState("networkidle", { timeout: 4_000 }).catch(() => {});
    const closeGuide = page.getByRole("button", { name: "Close setup guide" });
    if (await closeGuide.isVisible({ timeout: 1_500 }).catch(() => false)) {
      await closeGuide.click();
    }
    await page.getByRole("button", { name: "Global Search" }).click();
    await expect(page.getByPlaceholder(/Search items|SKU/i).first()).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Open Sync Centre" }).click();
    await expect(page.getByRole("dialog", { name: "Sync Centre" })).toBeVisible();
    await page.getByRole("button", { name: "Close sync centre" }).click();
    await page.getByRole("button", { name: "Toggle sidebar" }).click();
    await page.getByRole("button", { name: "Toggle sidebar" }).click();

    expect(issues, `Owner group 1 issues:\n${issues.join("\n")}`).toEqual([]);
  });

  test("owner screens group 2 (P01-P06, S01-S08, F01-F03, W01-W06)", async ({ page }) => {
    test.setTimeout(120_000);
    const issues: string[] = [];
    const state = { current: "", allowStaff503: false };
    attachMonitors(page, state, issues);
    await seedOwner(page, "Audit Group 2 Co");
    await auditScreenList(page, OWNER_GROUP_2, state, issues);
    expect(issues, `Owner group 2 issues:\n${issues.join("\n")}`).toEqual([]);
  });

  test("owner screens group 3 (J01-J03, T01-T04, R01-R06, C01-C09)", async ({ page }) => {
    test.setTimeout(120_000);
    const issues: string[] = [];
    const state = { current: "", allowStaff503: false };
    attachMonitors(page, state, issues);
    await seedOwner(page, "Audit Group 3 Co");
    await auditScreenList(page, OWNER_GROUP_3, state, issues);
    expect(issues, `Owner group 3 issues:\n${issues.join("\n")}`).toEqual([]);
  });
});
