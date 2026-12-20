import pg from "pg";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { test, expect, type APIRequestContext } from "@playwright/test";
import { provision } from "./provision";
test.skip(process.env.MS_E2E_FIXTURES !== "1", "Disposable fixture only");
function api(request: APIRequestContext) {
  return async (
    path: string,
    data?: unknown,
    status = data ? 201 : 200,
    key: string = randomUUID(),
    version?: string,
  ) => {
    const method = !data
      ? "GET"
      : /^(items|categories|employees|catalog)\//.test(path)
        ? "PUT"
        : "POST";
    const response = await request.fetch("/api/v1/" + path, {
      method,
      headers: { "Idempotency-Key": key, ...(version ? { "If-Match": version } : {}) },
      data,
    });
    expect(response.status(), path + " " + (await response.text()).slice(0, 500)).toBe(status);
    return response.json();
  };
}
test("M01–M12 • import, version, isolation, replay, custody and ledger", async ({
  page,
  playwright,
  baseURL,
}) => {
  const req = page.request,
    call = api(req);
  const { warehouseId, companyId } = await provision(req, "Rod mill");
  const date = "2025-01-02";
  const { units } = await call("masters/units");
  const kg = units.find((u: { symbol: string }) => u.symbol === "kg").id;
  const rod = (await call("masters/units", { name: "Rod", symbol: "rod", places: 0 })).id;
  const stage = async (entity: string, content: string) => {
    const headers = content.split("\n")[0]!.split(",");
    return call("imports", {
      action: "validate",
      fileName: "input.csv",
      file: Buffer.from(content).toString("base64"),
      entity,
      importKey: randomUUID(),
      policy: "reject",
      businessDate: date,
      sheet: "CSV",
      mapping: Object.fromEntries(headers.map((h) => [h, h])),
    });
  };
  const confirm = (
    r: { batchId: string; digest: string; mappingHash: string },
    excluded: number[] = [],
  ) => ({
    action: "confirm",
    batchId: r.batchId,
    digest: r.digest,
    mappingHash: r.mappingHash,
    reconciled: true,
    excluded,
  });
  const batch = await stage(
    "items",
    "sku,name,unit,barcode\nR1,Rod,kg,abc\nR2,Duplicate,kg,ABC\nR3,Broken,bad,abc3",
  );
  expect(batch.rows.map((r: { error: string }) => !!r.error)).toEqual([false, true, true]);
  await call("imports", confirm(batch), 409);
  expect((await call("masters/items")).items).toHaveLength(0);
  await call("imports", confirm(batch, [3, 4]));
  const item = (await call("masters/items")).items[0];
  const foreign = await playwright.request.newContext({ baseURL: baseURL! });
  try {
    await provision(foreign, "Other mill");
    expect((await api(foreign)("masters/items")).items).toHaveLength(0);
    await api(foreign)("items/" + item.id + "/rates", { rules: [] }, 409, randomUUID(), "1");
  } finally {
    await foreign.dispose();
  }
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  async function reconcile(expected: number) {
    await db.connect();
    try {
      await db.query("begin read only");
      await db.query("select set_config('app.company_id',$1,true)", [companyId]);
      const legs = await db.query(
        "select entered::text,factor::text,delta::text,value_delta::text from inv.movement m join inv.doc_line l on (l.company_id,l.id)=(m.company_id,m.line_id)",
      );
      expect(legs.rowCount).toBe(expected);
      expect(legs.rows[0]).toEqual({
        entered: "100.000000",
        factor: "14.800000000",
        delta: "1480.000000",
        value_delta: "88800.000000",
      });
      const result = await db.query(readFileSync("dev-docs/verification/reconcile.sql", "utf8"));
      expect((result as unknown as { rows: unknown[] }[]).map((r) => r.rows)).toEqual([[], []]);
      await db.query("rollback");
    } finally {
      await db.end();
    }
  }
  const convert = { unitId: rod, measured: false, factor: "14.8" };
  await call("items/" + item.id + "/units", convert, 201, randomUUID(), "1");
  await call("items/" + item.id + "/units", convert, 409, randomUUID(), "1");
  const opening = await stage(
    "openings",
    "sku,location,unit,qty,unitCost\nR1,MAIN-SELLABLE,rod,100,60",
  );
  expect(opening.totals[0], JSON.stringify(opening.rows)).toMatchObject({
    qty: "1480.000000",
    value: "88800.000000",
  });
  const key = randomUUID();
  const receipt = await call("imports", confirm(opening), 201, key);
  expect((await call("imports", confirm(opening), 201, key)).documents).toEqual(receipt.documents);
  expect((await call("imports", confirm(opening))).documents).toEqual(receipt.documents);
  expect((await call("masters/items")).items[0]).toMatchObject({
    owned_qty: "1480.000000",
    carrying_value: "88800.000000",
  });
  await call(
    "items/" + item.id + "/rates",
    { rules: [{ warehouseId, trigger: "1", target: "2", safety: "0" }], salesRate: "65" },
    201,
    randomUUID(),
    "2",
  );
  await reconcile(1);
  const category = randomUUID();
  await call("catalog/nodes/" + category, { kind: "category", name: "Steel", active: true });
  await call(
    "categories/" + category + "/fields",
    {
      fields: [
        {
          key_name: "grade",
          label: "Grade",
          data_type: "text",
          allowed_values: [],
          required: true,
        },
      ],
    },
    201,
    randomUUID(),
    "1",
  );
  await call("variants", {
    name: "Tube",
    baseUnitId: kg,
    rows: [{ sku: "T1", attributes: { grade: "A" } }],
  });
  await call("locations", { action: "warehouse", name: "Depot", code: "DEPOT", isDefault: false });
  const party = (await call("masters/parties", { name: "Buyer", customer: true, supplier: false }))
    .id;
  const price = {
    name: "Custom",
    side: "sales",
    partyId: party,
    validFrom: date,
    tiers: [{ itemId: item.id, unitId: kg, minQty: "10", rate: "62" }],
  };
  await call("price-lists/publish", price);
  await call("price-lists/publish", price, 409);
  expect(
    (
      await call("price-lists/resolve", {
        itemId: item.id,
        unitId: kg,
        minQty: "12",
        side: "sales",
        partyId: party,
        date,
      })
    ).price.name,
  ).toBe("Custom");
  await call("employees/" + randomUUID(), { code: "E1", name: "Operator", department: "Mill" });
  const loc = (await call("masters/locations")).locations.find(
    (l: { code: string }) => l.code === "MAIN-SELLABLE",
  ).id;
  const base = {
    businessDate: date,
    sourceId: randomUUID(),
    lines: [{ kind: "AR", partyId: party, amount: "25" }],
  };
  const review = (await call("openings", base)).review;
  const dues = await call("openings", { ...base, review, reconciled: true });
  await call("openings/reverse", { documentId: dues.documents[0].id, reason: "Correct duplicate" });
  await call(
    "items/" + item.id + "/units",
    { unitId: rod, measured: true },
    201,
    randomUUID(),
    "3",
  );
  const line = {
    kind: "stock",
    itemId: item.id,
    unitId: rod,
    locationId: loc,
    qty: "1",
    unitCost: "12",
  };
  await call("openings", { ...base, lines: [line] }, 409);
  expect(
    (await call("openings", { ...base, lines: [{ ...line, actual: "12.4" }] })).rows[0].baseQty,
  ).toBe("12.400000");
  const serial = await call("masters/items", {
    name: "Tool",
    sku: "S1",
    tracking: "serial",
    baseUnitId: kg,
  });
  await call(
    "openings",
    {
      ...base,
      lines: [{ ...line, itemId: serial.id, unitId: kg, trackingCode: "XX", qty: "0.5" }],
    },
    409,
  );
  const device = await call("devices", { label: "Offline device", consent: true });
  const hello = await call("sync/hello");
  const parent = {
    id: randomUUID(),
    type: "item.create.v1",
    dependsOn: [],
    data: { id: randomUUID(), sku: " r1 ", name: "Collision", baseUnitId: kg },
  };
  const child = {
    id: randomUUID(),
    type: "receipt.other.v1",
    data: { itemId: parent.data.id, qty: "12.4", unitCost: "60", locationId: loc },
    dependsOn: [parent.id],
  };
  const sync = (commands: unknown[]) =>
    call("sync/push", { deviceId: device.device.id, generation: hello.generation, commands }, 200);
  const failures = await sync([parent, child]);
  expect(failures.results[0]).toMatchObject({
    status: "conflict",
    extra: { match: { id: item.id } },
  });
  expect(failures.results[1].code).toBe("DEPENDENCY_BLOCKED");
  const corrected = {
    ...child,
    id: randomUUID(),
    data: { ...child.data, itemId: item.id },
    dependsOn: [],
  };
  expect((await sync([corrected])).results[0].status).toBe("applied");
  expect((await sync([corrected])).results[0].replayed).toBe(true);
  expect(
    (await call("masters/items")).items.find((i: { id: string }) => i.id === item.id).owned_qty,
  ).toBe("1492.400000");
});
