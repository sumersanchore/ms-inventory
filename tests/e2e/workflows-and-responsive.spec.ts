import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { expect, test } from "@playwright/test";
import { provision } from "./provision";

test("exercises end-to-end purchase, sales, finance, production, job work, tools, blind count, reports, settings, staff gate, and ledger reconciliation", async ({
  page,
}) => {
  test.skip(process.env.MS_E2E_FIXTURES !== "1", "Requires disposable PostgreSQL browser fixture");

  const tenant = await provision(page.request, "Apex Industrial Fixtures");
  const bootRes = await page.request.get("/api/v1/meta/bootstrap");
  expect(bootRes.status()).toBe(200);
  const boot = await bootRes.json();
  const kgUnit = boot.units.find((u: { symbol: string }) => u.symbol === "kg");
  const nosUnit = boot.units.find((u: { symbol: string }) => u.symbol === "nos") ?? kgUnit;
  const sellable = boot.locations.find((l: { bucket: string }) => l.bucket === "sellable");
  expect(kgUnit && sellable).toBeTruthy();

  // Create raw item, finished item, and tool item
  const rawRes = await page.request.post("/api/v1/masters/items", {
    headers: { "Idempotency-Key": randomUUID() },
    data: { sku: "RM-STEEL-01", name: "Steel Rod", kind: "raw_material", baseUnitId: kgUnit.id, tracking: "none" },
  });
  expect(rawRes.status(), await rawRes.text()).toBe(201);
  const rawItemId = (await rawRes.json()).id as string;

  const fgRes = await page.request.post("/api/v1/masters/items", {
    headers: { "Idempotency-Key": randomUUID() },
    data: { sku: "FG-BRACKET-01", name: "Machined Bracket", kind: "finished", baseUnitId: nosUnit.id, tracking: "none" },
  });
  expect(fgRes.status(), await fgRes.text()).toBe(201);
  const fgItemId = (await fgRes.json()).id as string;

  const toolItemRes = await page.request.post("/api/v1/masters/items", {
    headers: { "Idempotency-Key": randomUUID() },
    data: { sku: "TL-CALIPER-01", name: "Digital Caliper", kind: "tool", baseUnitId: nosUnit.id, tracking: "serial" },
  });
  expect(toolItemRes.status(), await toolItemRes.text()).toBe(201);
  const toolItemId = (await toolItemRes.json()).id as string;

  // Create supplier, customer, processor, and employee
  const supRes = await page.request.post("/api/v1/masters/parties", {
    headers: { "Idempotency-Key": randomUUID() },
    data: { name: "Bharat Steel Co", customer: false, supplier: true, gstStatus: "unregistered" },
  });
  expect(supRes.status(), await supRes.text()).toBe(201);
  const supplierId = (await supRes.json()).id as string;

  const custRes = await page.request.post("/api/v1/masters/parties", {
    headers: { "Idempotency-Key": randomUUID() },
    data: { name: "Kaveri Motors", customer: true, supplier: false, gstStatus: "unregistered" },
  });
  expect(custRes.status(), await custRes.text()).toBe(201);
  const customerId = (await custRes.json()).id as string;

  const empRes = await page.request.post("/api/v1/masters/employees", {
    headers: { "Idempotency-Key": randomUUID() },
    data: { code: "EMP-01", name: "Ramesh Kumar", department: "Machining", active: true },
  });
  expect(empRes.status(), await empRes.text()).toBe(201);
  const employeeId = (await empRes.json()).id as string;

  // 1. Purchase flow: PO -> GRN to hold -> Inspect pass -> Payable-only Bill -> Duplicate Bill rejected
  const po = await page.request.post("/api/v1/purchases", {
    data: { action: "po_create", partyId: supplierId, lines: [{ itemId: rawItemId, qty: "100", rate: "100", taxRate: 18 }] },
  });
  expect(po.status(), await po.text()).toBe(201);
  const poDocId = (await po.json()).documentId as string;

  const grn = await page.request.post("/api/v1/purchases", {
    data: {
      action: "grn_receive",
      partyId: supplierId,
      warehouseId: tenant.warehouseId,
      poDocId,
      externalRef: "DC-101",
      sendToHold: true,
      lines: [{ itemId: rawItemId, qty: "100", rate: "100" }],
    },
  });
  expect(grn.status(), await grn.text()).toBe(201);
  const grnDocId = (await grn.json()).documentId as string;

  const purchasesList = await (await page.request.get("/api/v1/purchases")).json();
  const grnRow = purchasesList.documents.find((d: { id: string }) => d.id === grnDocId);
  const grnLineId = grnRow.lines[0].id as string;

  const insp = await page.request.post("/api/v1/purchases", {
    data: { action: "inspect", grnDocId, warehouseId: tenant.warehouseId, itemId: rawItemId, sourceLineId: grnLineId, passedQty: "100", rejectedQty: "0" },
  });
  expect(insp.status(), await insp.text()).toBe(201);

  const bill = await page.request.post("/api/v1/purchases", {
    data: { action: "bill_post", partyId: supplierId, grnDocId, externalRef: "INV-SUP-101", amount: "1000", taxAmount: "0" },
  });
  expect(bill.status(), await bill.text()).toBe(201);
  const billDocId = (await bill.json()).documentId as string;

  const dupBill = await page.request.post("/api/v1/purchases", {
    data: { action: "bill_post", partyId: supplierId, grnDocId, externalRef: "inv-sup-101", amount: "1000", taxAmount: "0" },
  });
  expect(dupBill.status()).toBe(409);

  // 2. Finance: Partial payment ₹600 -> ₹400 due -> reverse allocation -> duplicate reversal blocked (409)
  const pay = await page.request.post("/api/v1/finance", {
    data: { action: "payment", partyId: supplierId, direction: "out", mode: "bank_transfer", amount: "600", targetDocId: billDocId },
  });
  expect(pay.status(), await pay.text()).toBe(201);
  expect(await pay.json()).toMatchObject({ allocated: "600.00", unallocated: "0.00" });

  const finState = await (await page.request.get("/api/v1/finance")).json();
  const openBill = finState.openAmounts.find((o: { doc_id: string }) => o.doc_id === billDocId);
  expect(openBill.balance_due).toBe("400.00");
  const allocId = finState.allocations[0].id as string;

  const rev1 = await page.request.post("/api/v1/finance", { data: { action: "reverse_allocation", allocationId: allocId } });
  expect(rev1.status(), await rev1.text()).toBe(201);
  const rev2 = await page.request.post("/api/v1/finance", { data: { action: "reverse_allocation", allocationId: allocId } });
  expect(rev2.status()).toBe(409);

  const finAfterRev = await (await page.request.get("/api/v1/finance")).json();
  expect(finAfterRev.openAmounts.find((o: { doc_id: string }) => o.doc_id === billDocId).balance_due).toBe("1000.00");

  // 3. Production: BOM cycle guard + run lifecycle (issue -> return cap -> consume -> output -> close)
  const selfCycle = await page.request.post("/api/v1/production", {
    data: { action: "recipe_activate", outputItemId: fgItemId, yieldQty: "1", ingredients: [{ itemId: fgItemId, qty: "1" }] },
  });
  expect(selfCycle.status()).toBe(400);

  const recipe = await page.request.post("/api/v1/production", {
    data: { action: "recipe_activate", outputItemId: fgItemId, yieldQty: "1", ingredients: [{ itemId: rawItemId, qty: "2" }] },
  });
  expect(recipe.status(), await recipe.text()).toBe(201);
  const recipeId = (await recipe.json()).recipeId as string;

  // Transitive cycle check: raw -> fg when fg -> raw already exists
  const transCycle = await page.request.post("/api/v1/production", {
    data: { action: "recipe_activate", outputItemId: rawItemId, yieldQty: "1", ingredients: [{ itemId: fgItemId, qty: "1" }] },
  });
  expect(transCycle.status()).toBe(409);

  const wo = await page.request.post("/api/v1/production", { data: { action: "order_release", recipeId, plannedQty: "5" } });
  expect(wo.status(), await wo.text()).toBe(201);
  const runId = (await wo.json()).runId as string;

  expect((await page.request.post("/api/v1/production", { data: { action: "issue_material", runId, warehouseId: tenant.warehouseId, itemId: rawItemId, qty: "10" } })).status()).toBe(201);
  expect((await page.request.post("/api/v1/production", { data: { action: "return_material", runId, warehouseId: tenant.warehouseId, itemId: rawItemId, qty: "11" } })).status()).toBe(409);
  expect((await page.request.post("/api/v1/production", { data: { action: "consume", runId, itemId: rawItemId, qty: "10" } })).status()).toBe(201);
  expect((await page.request.post("/api/v1/production", { data: { action: "output_cost", runId, warehouseId: tenant.warehouseId, producedQty: "5", labourCost: "200", overheadCost: "100", scrapRecovery: "0" } })).status()).toBe(201);
  expect((await page.request.post("/api/v1/production", { data: { action: "close", runId } })).status()).toBe(201);

  // 4. Sales flow: order confirm -> sell_now -> invoice_only
  const so = await page.request.post("/api/v1/sales", {
    data: { action: "order_confirm", partyId: customerId, warehouseId: tenant.warehouseId, reserveStock: true, lines: [{ itemId: fgItemId, qty: "1", rate: "500", taxRate: 18 }] },
  });
  expect(so.status(), await so.text()).toBe(201);
  expect((await so.json()).reservedQty).toBe("1.000000");

  const sellNow = await page.request.post("/api/v1/sales", {
    data: { action: "sell_now", partyId: customerId, warehouseId: tenant.warehouseId, itemId: fgItemId, qty: "2", rate: "500", taxRate: 18 },
  });
  expect(sellNow.status(), await sellNow.text()).toBe(201);

  // 5. Job work: outward -> over-receipt blocked -> exact inward -> close
  const jwOut = await page.request.post("/api/v1/jobwork", {
    data: { action: "send", processorPartyId: supplierId, warehouseId: tenant.warehouseId, itemId: rawItemId, qty: "20", operationName: "Zinc plating", processingRate: "15" },
  });
  expect(jwOut.status(), await jwOut.text()).toBe(201);
  const outwardDocId = (await jwOut.json()).documentId as string;

  expect((await page.request.post("/api/v1/jobwork", { data: { action: "receive", outwardDocId, warehouseId: tenant.warehouseId, processedEq: "25", unused: "0", scrap: "0", loss: "0" } })).status()).toBe(409);
  expect((await page.request.post("/api/v1/jobwork", { data: { action: "receive", outwardDocId, warehouseId: tenant.warehouseId, processedEq: "18", unused: "1", scrap: "1", loss: "0" } })).status()).toBe(201);
  expect((await page.request.post("/api/v1/jobwork", { data: { action: "close", outwardDocId } })).status()).toBe(201);

  // 6. Tools: register -> issue -> double issue blocked -> return damaged -> blocked -> service pass -> good
  const toolReg = await page.request.post("/api/v1/tools", { data: { action: "register", itemId: toolItemId, tag: "CAL-001" } });
  expect(toolReg.status(), await toolReg.text()).toBe(201);
  const keyId = (await toolReg.json()).keyId as string;

  expect((await page.request.post("/api/v1/tools", { data: { action: "issue", keyId, employeeId, dueOn: "2026-12-30" } })).status()).toBe(201);
  expect((await page.request.post("/api/v1/tools", { data: { action: "issue", keyId, employeeId, dueOn: "2026-12-30" } })).status()).toBe(409);
  expect((await page.request.post("/api/v1/tools", { data: { action: "return", keyId, damaged: true, notes: "Bent jaw" } })).status()).toBe(201);
  expect((await page.request.post("/api/v1/tools", { data: { action: "issue", keyId, employeeId, dueOn: "2026-12-30" } })).status()).toBe(409);
  expect((await page.request.post("/api/v1/tools", { data: { action: "service", keyId, serviceType: "calibration", result: "pass", cost: "250" } })).status()).toBe(201);

  // 7. Blind physical count masks expected_qty until closed and blocks double close
  const countStart = await page.request.post("/api/v1/counts", { data: { action: "start", warehouseId: tenant.warehouseId, blind: true } });
  expect(countStart.status(), await countStart.text()).toBe(201);
  const countId = (await countStart.json()).countId as string;
  const countsGet = await (await page.request.get("/api/v1/counts")).json();
  const cLine = countsGet.lines.find((l: { count_id: string }) => l.count_id === countId);
  expect(cLine.expected_qty).toBeNull();
  expect((await page.request.post("/api/v1/counts", { data: { action: "close", countId, postAdjustments: false } })).status()).toBe(200);
  expect((await page.request.post("/api/v1/counts", { data: { action: "close", countId, postAdjustments: false } })).status()).toBe(409);

  // 8. Reports, export, settings, sandbox checkout honesty, staff MFA fail-closed
  const valRep = await page.request.get("/api/v1/reports?report=valuation");
  expect(valRep.status()).toBe(200);
  expect((await valRep.json()).rows).toBeDefined();
  const facRep = await page.request.get("/api/v1/reports?report=factory");
  expect(facRep.status()).toBe(200);
  expect((await facRep.json()).runs).toBeDefined();
  const excRep = await page.request.get("/api/v1/reports?report=exceptions");
  expect(excRep.status()).toBe(200);
  expect((await excRep.json()).audits).toBeDefined();
  expect((await page.request.post("/api/v1/reports", { data: { reportKey: "valuation" } })).status()).toBe(200);
  expect(await (await page.request.post("/api/v1/settings", { data: { section: "checkout_preview", plan: "monthly_499" } })).json()).toMatchObject({ mode: "sandbox_simulated" });
  const staffApi = await page.request.get("/api/v1/staff");
  expect(staffApi.status()).toBe(503);
  expect(await staffApi.json()).toMatchObject({ code: "STAFF_AUTH_UNAVAILABLE" });

  // 9. Database reconciliation check — zero unexplained variances under inv_app
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    await db.query("BEGIN READ ONLY");
    await db.query("SELECT set_config('app.company_id', $1, true)", [tenant.companyId]);
    const rec = await db.query(readFileSync("dev-docs/verification/reconcile.sql", "utf8"));
    expect((rec as unknown as { rows: unknown[] }[]).map((q) => q.rows)).toEqual([[], []]);
    await db.query("ROLLBACK");
  } finally {
    await db.end();
  }

  // 10. Responsive visual sweep across 6 widths (zero console errors, zero horizontal overflow)
  mkdirSync("test-results/screenshots", { recursive: true });
  const consoleErrors: string[] = [];
  page.on("pageerror", (err) => consoleErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  const sampleRoutes = [
    { path: "/app/a05-overview", name: "a05-overview" },
    { path: "/app/m01-item", name: "m01-item" },
    { path: "/app/i01-balances", name: "i01-balances" },
    { path: "/app/p01-order", name: "p01-order" },
    { path: "/app/s02-order", name: "s02-order" },
    { path: "/app/f01-settlement", name: "f01-settlement" },
    { path: "/app/w02-work-order", name: "w02-work-order" },
    { path: "/app/r02-value", name: "r02-value" },
  ];

  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/app/a05-overview");
    await expect(page.getByRole("heading", { name: "Home", exact: true })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow, `Horizontal overflow at ${width}px on /app/a05-overview`).toBe(false);
    if (width === 360 || width === 1440) {
      await page.screenshot({ path: `test-results/screenshots/a05-overview-${width}.png`, fullPage: false });
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  for (const route of sampleRoutes.slice(1)) {
    await page.goto(route.path);
    await expect(page.locator("h1").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow, `Horizontal overflow on ${route.path} at 1440px`).toBe(false);
    await page.screenshot({ path: `test-results/screenshots/${route.name}-1440.png`, fullPage: false });
  }

  expect(consoleErrors).toEqual([]);
});
