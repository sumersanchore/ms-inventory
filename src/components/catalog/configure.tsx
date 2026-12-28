"use client";

import { useState } from "react";
import Decimal from "decimal.js";
import Link from "next/link";
import { NewUnit } from "./masters";
import {
  attempt,
  button,
  Field,
  formData,
  grid,
  money,
  obj,
  panel,
  Primary,
  Register,
  today,
  Toggle,
  type Props,
  type Row,
} from "./common";

type Config = Props & { screen: number };
export function Configure({ screen, data, send }: Props & { screen: number }) {
  switch (screen) {
    case 2:
      return <ItemOptions screen={screen} data={data} send={send} />;
    case 3:
      return <Variants data={data} send={send} />;
    case 4:
      return <TaxonomyView data={data} send={send} />;
    case 5:
      return <FieldsView data={data} send={send} />;
    case 6:
      return <ItemOptions screen={screen} data={data} send={send} />;
    case 7:
      return <LocationsView data={data} send={send} />;
    case 9:
      return <ItemOptions screen={screen} data={data} send={send} />;
    case 10:
      return <EmployeesView data={data} send={send} />;
    default:
      return null;
  }
}

function ItemOptions({ data, send, screen }: Config) {
  const [selected, pick] = useState(""),
    [proposed, setProposed] = useState(""),
    [measured, setMeasured] = useState(false),
    [side, setSide] = useState("sales");
  const i = data.items.find((r) => r.id === selected);
  const rates = screen === 2,
    convert = screen === 6;
  const rules = data.reorderRules.filter((r) => r.item_id === selected);
  const owned = new Decimal(i?.owned_qty ?? 0);
  const average = owned.gt(0) ? new Decimal(i!.carrying_value!).div(owned) : null;
  const choices = data.units?.filter((u) =>
    convert
      ? u.id !== i?.base_unit_id
      : u.id === i?.base_unit_id ||
        data.conversions.some((x) => x.unit_id === u.id && x.item_id === selected),
  );
  return (
    <>
      {convert && (
<NewUnit send={send}/>
      )}
      <div className={panel}>
        <Field
          k="item"
          label="Item"
          options={data.items}
          on={(v) => {
            pick(v);
            setProposed("");
            setMeasured(false);
          }}
        />
        {!i ? (
          <p>Choose an item to continue.</p>
        ) : (
          <form
            key={i.id + "/" + i.version}
            className="space-y-4"
            onSubmit={(e) => {
              const f = formData(e);
              if (rates) {
                const thresholds = data.warehouses.flatMap((w) =>
                  f["trigger" + w.id] || f["target" + w.id] || f["safety" + w.id]
                    ? [
                        {
                          warehouseId: w.id,
                          trigger: f["trigger" + w.id] || "0",
                          target: f["target" + w.id],
                          safety: f["safety" + w.id] || "0",
                        },
                      ]
                    : [],
                );
                attempt(
                  send(
                    "items/" + selected + "/rates",
                    {
                      purchaseRate: f.purchaseRate || null,
                      salesRate: f.salesRate || null,
                      supplierId: f.supplierId || null,
                      taxCode: f.taxCode || null,
                      hsnSac: f.hsnSac || null,
                      leadDays: f.leadDays ? Number(f.leadDays) : null,
                      rules: thresholds,
                    },
                    i.version,
                  ),
                );
              } else if (convert)
                attempt(
                  send(
                    "items/" + selected + "/units",
                    { unitId: f.unitId, measured, factor: f.factor || null },
                    i.version,
                  ),
                );
              else {
                const tier = { itemId: selected, unitId: f.unitId, minQty: f.minQty };
                const scope = { side, partyId: f.partyId || null };
                const lookup =
                  (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "lookup";
                attempt(
                  lookup
                    ? send("price-lists/resolve", { ...scope, ...tier, date: f.validFrom })
                    : send("price-lists/publish", {
                        ...scope,
                        name: f.name,
                        validFrom: f.validFrom,
                        validTo: f.validTo || null,
                        tiers: [{ ...tier, rate: f.rate }],
                      }),
                );
              }
            }}
          >
            {rates ? (
              <>
                <p>
                  Last purchase {money(i.last_cost)} · Average cost {money(average?.toString())} ·
                  Proposed {money(proposed || i.sales_rate)}{" "}
                  {proposed && i.last_cost && new Decimal(proposed).lt(i.last_cost) && (
                    <strong className="text-red-800">Below last cost</strong>
                  )}
                </p>
                <div className={grid}>
                  <Field
                    k="purchaseRate"
                    label="Purchase cost (₹)"
                    initial={i.purchase_rate}
                    type="number"
                    optional
                  />
                  <Field
                    k="salesRate"
                    label="Selling rate (₹)"
                    initial={i.sales_rate}
                    type="number"
                    optional
                    on={setProposed}
                  />
                  <Field
                    k="supplierId"
                    label="Preferred vendor"
                    initial={i.preferred_supplier_id}
                    options={data.parties.filter((p) => p.supplier)}
                    optional
                  />
                  <Field k="taxCode" label="Tax code" initial={i.tax_code} optional />
                  <Field k="hsnSac" label="HSN / SAC" initial={i.hsn_sac} optional />
                  <Field
                    k="leadDays"
                    label="Lead days"
                    type="number"
                    initial={i.lead_time_days}
                    step="1"
                    optional
                  />
                </div>
                {i.kind !== "service" &&
                  data.warehouses.map((w) => (
                    <Threshold key={w.id} w={w} rule={rules.find((r) => r.warehouse_id === w.id)} />
                  ))}
                <Primary>Save rates</Primary>
              </>
            ) : convert ? (
              <>
                <p>Stocked in {i.unit_symbol} · One alternate equals the factor × base.</p>
                <div className={grid}>
                  <Field k="unitId" label="Alternate unit" options={choices} />
                  <Toggle
                    k="measured"
                    label="Use actual weight for each receipt"
                    on={setMeasured}
                  />
                  {!measured && (
                    <Field k="factor" label={"Factor in " + i.unit_symbol} type="number" />
                  )}
                </div>
                <Primary>Save conversion</Primary>
              </>
            ) : (
              <>
                <div className={grid}>
                  <Field k="name" label="List name" />
                  <Field
                    k="side"
                    label="Scope"
                    options={["sales", "purchase"]}
                    initial={side}
                    on={setSide}
                  />
                  <Field
                    k="partyId"
                    label="Party (blank for all)"
                    options={data.parties.filter((p) =>
                      side === "sales" ? p.customer : p.supplier,
                    )}
                    optional
                  />
                  <Field
                    k="validFrom"
                    label="Valid from / lookup date"
                    type="date"
                    initial={today()}
                  />
                  <Field k="validTo" label="Valid to" type="date" optional />
                  <Field k="unitId" label="Unit" options={choices} initial={i.base_unit_id} />
                  <Field k="minQty" label="Minimum quantity" type="number" initial="1" />
                  <Field k="rate" label="Rate (₹)" type="number" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Primary>Publish list</Primary>
                  <button className={button} value="lookup" formNoValidate>
                    Check winning price
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </div>
      {convert ? (
        <Register
          rows={data.conversions}
          columns={{
            sku: "SKU",
            unit_symbol: "Purchased",
            factor: "Fixed factor",
            measured: "Measured",
            base_unit_symbol: "Stocked",
          }}
        />
      ) : rates ? (
        <Register
          rows={data.items}
          columns={{
            sku: "SKU",
            purchase_rate: "Purchase",
            sales_rate: "Selling",
            supplier_name: "Vendor",
          }}
        />
      ) : (
        <Register
          rows={data.tiers}
          columns={{
            list_name: "List",
            sku: "SKU",
            unit_symbol: "Unit",
            min_qty: "Minimum",
            rate: "Rate",
          }}
        />
      )}
    </>
  );
}
function Threshold({ w, rule }: { w: Row; rule: Row | undefined }) {
  const [trigger, setTrigger] = useState(rule?.reorder_level ?? ""),
    [target, setTarget] = useState(rule?.target_level ?? "");
  return (
    <fieldset className={grid}>
      <legend>{w.name}</legend>
      <Field
        k={"trigger" + w.id}
        label="Reorder point"
        type="number"
        initial={trigger}
        on={setTrigger}
        optional
      />
      <Field
        k={"target" + w.id}
        label="Target"
        type="number"
        initial={target}
        on={setTarget}
        optional
      />
      <Field
        k={"safety" + w.id}
        label="Safety stock"
        type="number"
        initial={rule?.safety_stock}
        optional
      />
      {target && new Decimal(target).lte(trigger || 0) && (
        <p role="alert">Target must exceed trigger</p>
      )}
    </fieldset>
  );
}
function Variants({ data, send }: Props) {
  const [axes, setAxes] = useState(["Grade=A,B", "Size=10,20"]),
    [prefix, setPrefix] = useState(""),
    [group, setGroup] = useState(""),
    [unit, setUnit] = useState(""),
    [omit, setOmit] = useState<string[]>([]);
  const combinations = axes.reduce<Record<string, string>[]>(
    (rows, axis) => {
      const [k, v] = axis.split("=");
      const values =
        v
          ?.split(",")
          .map((s) => s.trim())
          .filter(Boolean) ?? [];
      return k?.trim()
        ? rows
            .flatMap((r) => values.slice(0, 101).map((value) => ({ ...r, [k.trim()]: value })))
            .slice(0, 101)
        : [];
    },
    [{}],
  );
  const names = combinations.map((r) => Object.values(r).join("-"));
  const duplicate =
    new Set(names.map((n) => n.toLowerCase())).size !== names.length ||
    data.groups.some((g) => g.name.toLowerCase() === group.trim().toLowerCase());
  const count = names.filter((n) => !omit.includes(n)).length;
  return (
    <>
      <form
        className={panel}
        onSubmit={(e) => {
          const f = formData(e);
          attempt(
            send("variants", {
              name: group,
              baseUnitId: unit,
              rows: combinations.flatMap((attributes, i) =>
                f["use" + i] ? [{ sku: f["sku" + i], attributes }] : [],
              ),
            }),
          );
        }}
      >
        <div className={grid}>
          <Field k="name" label="Group name" on={setGroup} />
          <Field k="unitId" label="Base unit" options={data.units} on={setUnit} />
          <Field k="prefix" label="SKU prefix" on={setPrefix} />
        </div>
        <p>Use Attribute=value,value. Up to 100 combinations per group.</p>
        {axes.map((a, i) => (
          <Field
            key={i}
            label={"Attribute " + (i + 1)}
            k={"axis" + i}
            initial={a}
            on={(v) => {
              setAxes(axes.map((s, n) => (n === i ? v : s)));
              setOmit([]);
            }}
          />
        ))}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} onClick={() => setAxes([...axes, ""])}>
            Add attribute
          </button>
          <button
            type="button"
            disabled={axes.length === 1}
            className={button}
            onClick={() => setAxes(axes.slice(0, -1))}
          >
            Remove last
          </button>
        </div>
        <p>
          {count} SKUs selected ·{" "}
          {!unit
            ? "Choose a unit"
            : duplicate
              ? "Duplicate name or combination"
              : names.length > 100
                ? "Reduce combinations"
                : "Review each SKU"}
        </p>
        {names.length <= 100 &&
          names.map((n, i) => (
            <div key={i + n} className={grid}>
              <Toggle
                k={"use" + i}
                label={n}
                initial={!omit.includes(n)}
                on={(v) => setOmit(v ? omit.filter((x) => x !== n) : [...omit, n])}
              />
              <Field
                key={prefix + n}
                k={"sku" + i}
                label="SKU"
                initial={prefix + "-" + n}
                disabled={omit.includes(n)}
              />
            </div>
          ))}
        <Primary disabled={!count || duplicate || names.length > 100 || !unit}>
          Create variants
        </Primary>
      </form>
      <Register
        rows={data.groups.map((g) => ({
          ...g,
          total: data.items
            .filter((i) => i.variant_group_id === g.id && i.base_unit_id === g.base_unit_id)
            .reduce((n, i) => n.plus(i.owned_qty!), new Decimal(0))
            .toString(),
        }))}
        columns={{ name: "Group", variant_count: "SKUs", total: "Confirmed", unit_symbol: "Unit" }}
      />
    </>
  );
}

function TaxonomyView({ data, send }: Props) {
  const [editing, setEditing] = useState<Row | undefined>();
  const [kind, setKind] = useState<"category" | "brand">("category");

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    const f = formData(e);
    const id = editing?.id ?? crypto.randomUUID();
    attempt(
      send(
        `catalog/nodes/${id}`,
        {
          id,
          name: f.name,
          kind,
          parentId: kind === "category" ? f.parentId || null : null,
          active: !f.archive,
        },
        editing?.version,
      ).then(() => setEditing(undefined)),
    );
  }

  return (
    <>
      <form key={editing?.id ?? kind} className={panel} onSubmit={handleSubmit}>
        <h2 className="text-base font-semibold">
          {editing ? `Edit ${editing.name}` : "New category or brand"}
        </h2>
        <div className={grid}>
          <Field
            k="kind"
            label="Kind"
            options={["category", "brand"]}
            initial={kind}
            on={(v) => setKind(v as "category" | "brand")}
            disabled={!!editing}
          />
          <Field k="name" label="Name" initial={editing?.name} />
          {kind === "category" ? (
            <Field
              k="parentId"
              label="Parent category"
              options={data.categories.filter((c) => c.id !== editing?.id)}
              initial={editing?.parent_id}
              optional
            />
          ) : null}
          {editing ? (
            kind === "category" &&
            data.categories.some((a) => a.parent_id === editing.id && !a.archived_at) ? (
              <p>Move active children before archiving.</p>
            ) : (
              <Toggle k="archive" label="Archive node" initial={!!editing.archived_at} />
            )
          ) : null}
        </div>
        <div className="flex gap-2">
          <Primary>Save record</Primary>
          {editing ? (
            <button type="button" className={button} onClick={() => setEditing(undefined)}>
              Cancel
            </button>
          ) : null}
        </div>
      </form>
      <Register
        rows={data.categories}
        columns={{
          name: "Category",
          parent_id: "Parent ID",
          item_count: "Linked items",
          archived_at: "Archived",
        }}
        on={(r) => {
          setKind("category");
          setEditing(r);
        }}
      />
      <Register
        rows={data.brands}
        columns={{ name: "Brand", item_count: "Linked items", archived_at: "Archived" }}
        on={(r) => {
          setKind("brand");
          setEditing(r);
        }}
      />
    </>
  );
}

function FieldsView({ data, send }: Props) {
  const [categoryId, setCategoryId] = useState(data.categories[0]?.id ?? "");
  const cat = data.categories.find((c) => c.id === categoryId);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    const f = formData(e);
    if (!cat) return;
    attempt(
      send(
        `categories/${cat.id}/fields`,
        {
          categoryId: cat.id,
          fields: [
            ...currentFields.filter((a) => a.key_name !== f.key_name).map(definition),
            {
              key_name: f.key_name,
              label: f.label,
              data_type: f.data_type,
              unit_hint: f.unit_hint || null,
              allowed_values: f.allowed_values
                ? f.allowed_values
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean)
                : [],
              required: !!f.required,
            },
          ],
        },
        cat.version,
      ),
    );
  }

  function definition(a: Row) {
    return {
      key_name: a.key_name,
      label: a.label,
      data_type: a.data_type,
      unit_hint: a.unit_hint,
      allowed_values: obj<string[]>(a.allowed_values),
      required: !!a.required,
    };
  }
  function move(from: number, to: number) {
    if (!cat) return;
    const fields = currentFields.map(definition);
    fields.splice(to, 0, ...fields.splice(from, 1));
    attempt(send("categories/" + cat.id + "/fields", { fields }, cat.version));
  }
  const currentFields = (data.attributes ?? []).filter((a) => a.category_id === categoryId);

  return (
    <>
      <form className={panel} onSubmit={handleSubmit}>
        <h2 className="text-base font-semibold">Category specifications</h2>
        <div className={grid}>
          <Field
            k="categoryId"
            label="Category"
            options={data.categories}
            initial={categoryId}
            on={setCategoryId}
          />
          <Field k="key_name" label="Field key (snake_case)" />
          <Field k="label" label="Label" />
          <Field
            k="data_type"
            label="Type"
            options={["text", "number", "select", "boolean", "date"]}
            initial="text"
          />
          <Field k="unit_hint" label="Unit hint" optional />
          <Field k="allowed_values" label="Allowed values (comma-separated)" optional />
          <Toggle k="required" label="Required field" />
        </div>
        <Primary disabled={!cat}>Apply fields</Primary>
      </form>
      <section className={panel}>
        <p>Sample · Diameter 20 mm. Enter an existing field key to replace its definition.</p>
        {currentFields.map((a, i) => (
          <div className="flex flex-wrap items-center gap-2" key={a.id}>
            <span>
              {a.label} · {a.data_type} {a.unit_hint} {obj<string[]>(a.allowed_values).join(", ")}{" "}
              {a.required && "Required"}
            </span>
            <button
              type="button"
              className={button}
              disabled={i === 0}
              onClick={() => move(i, i - 1)}
            >
              Move up
            </button>
            <button
              type="button"
              className={button}
              disabled={i === currentFields.length - 1}
              onClick={() => move(i, i + 1)}
            >
              Move down
            </button>
          </div>
        ))}
      </section>
      <Register
        rows={currentFields}
        columns={{ key_name: "Key", label: "Label", data_type: "Type", unit_hint: "Unit" }}
      />
    </>
  );
}

function LocationsView({ data, send }: Props) {
  const [mode, setMode] = useState<"warehouse" | "bin">("warehouse");

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    const f = formData(e);
    if (mode === "warehouse") {
      attempt(
        send("locations", {
          action: "warehouse",
          name: f.name,
          code: f.code,
          address: f.address || null,
          isDefault: !!f.isDefault,
        }),
      );
      return;
    }
    const w = data.warehouses.find((x) => x.id === f.warehouseId);
    attempt(
      send(
        "locations",
        {
          action: "bin",
          warehouseId: f.warehouseId,
          binCode: f.binCode,
          zone: f.zone || null,
          rack: f.rack || null,
          shelf: f.shelf || null,
        },
        w?.version,
      ),
    );
  }

  return (
    <>
      <div className="flex gap-2">
        <button type="button" className={button} onClick={() => setMode("warehouse")}>
          New warehouse
        </button>
        <button type="button" className={button} onClick={() => setMode("bin")}>
          New bin
        </button>
      </div>
      <form className={panel} onSubmit={handleSubmit}>
        <h2 className="text-base font-semibold">
          {mode === "warehouse" ? "Add warehouse" : "Add sellable bin"}
        </h2>
        <div className={grid}>
          {mode === "warehouse" ? (
            <>
              <Field k="code" label="Warehouse code" />
              <Field k="name" label="Warehouse name" />
              <Field k="address" label="Address" optional />
              <Toggle k="isDefault" label="Default warehouse" />
            </>
          ) : (
            <>
              <Field k="warehouseId" label="Warehouse" options={data.warehouses} />
              <Field k="binCode" label="Bin code" />
              <Field k="zone" label="Zone" optional />
              <Field k="rack" label="Rack" optional />
              <Field k="shelf" label="Shelf" optional />
            </>
          )}
        </div>
        <Primary>Save location</Primary>
      </form>
      <section className={panel}>
        {data.warehouses.map((w) => (
          <div key={w.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {w.name} · {w.occupied} occupied or frozen bins · {w.pending} pending transfers{" "}
              {w.is_default && "· Default warehouse"}
            </span>
            <button
              className={button}
              type="button"
              disabled={!!w.is_default || Number(w.occupied) > 0 || Number(w.pending) > 0}
              onClick={() => {
                if (confirm("Close " + w.name + "?"))
                  attempt(send("locations", { action: "close", warehouseId: w.id }, w.version));
              }}
            >
              Close warehouse
            </button>
          </div>
        ))}
      </section>
      <Register
        rows={data.locations.filter((l) => !l.archived_at)}
        columns={{ code: "Location code", bucket: "Bucket", bin_code: "Bin" }}
      />
    </>
  );
}

function EmployeesView({ data, send }: Props) {
  const [editing, setEditing] = useState<Row | undefined>();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    const f = formData(e);
    const id = editing?.id ?? crypto.randomUUID();
    attempt(
      send(
        `employees/${id}`,
        {
          id,
          code: f.code,
          name: f.name,
          department: f.department,
          phone: f.phone || null,
          active: !f.inactive,
        },
        editing?.version,
      ).then(() => setEditing(undefined)),
    );
  }

  return (
    <>
      <form key={editing?.id ?? "new"} className={panel} onSubmit={handleSubmit}>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">
            {editing ? `Edit ${editing.name}` : "New employee record"}
          </h2>
          <span className="text-xs text-[#5A5F66]">Record only · no login</span>
        </div>
        <div className={grid}>
          <Field k="code" label="Employee ID" initial={editing?.code} />
          <Field k="name" label="Full name" initial={editing?.name} />
          <Field k="department" label="Department" initial={editing?.department} />
          <Field k="phone" label="Phone" type="tel" initial={editing?.phone} optional />
          {editing ? (
            <Toggle
              k="inactive"
              label="Mark inactive (requires zero tools out)"
              initial={!!editing.inactive_at}
            />
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          <Primary>Save employee</Primary>
          {editing ? (
            <button type="button" className={button} onClick={() => setEditing(undefined)}>
              Cancel
            </button>
          ) : null}
          <Link href="/app/t03-checkin" className="text-xs text-[#0F4C81] underline">
            Tool return & check-in (T03)
          </Link>
        </div>
      </form>
      <Register
        rows={data.employees}
        columns={{
          code: "Code",
          name: "Name",
          department: "Department",
          phone: "Phone",
          active_tools: "Open issues",
          inactive_at: "Inactive since",
        }}
        on={setEditing}
      />
    </>
  );
}
