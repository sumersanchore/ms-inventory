"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Decimal from "decimal.js";
import { X } from "lucide-react";
import { useOfflineSyncState } from "@/components/sync-centre";
import {
  grid,
  panel,
  button,
  Field,
  Toggle,
  Register,
  Primary,
  attempt,
  formData,
  money,
  obj,
  type Row,
  type Props,
  type Values,
} from "./common";

export function Masters({ data, send, screen }: Props & { screen: number }) {
  const [record, setRecord] = useState<Row>(),
    [reset, setReset] = useState(0);
  const clear = () => {
    setRecord(undefined);
    setReset((n) => n + 1);
  };
  const items = screen === 1;
  return (
    <>
      <Editor key={record?.id ?? reset} {...{ data, send, screen, clear, record }} />
      {items ? (
        <Register
          rows={data.items}
          columns={{
            sku: "SKU",
            name: "Name",
            barcode: "Barcode",
            unit_symbol: "Unit",
            owned_qty: "Confirmed",
            tracking: "Tracking",
          }}
          on={setRecord}
        />
      ) : (
        <Register
          rows={data.parties}
          columns={{
            name: "Display name",
            code: "Code",
            phone: "Phone",
            gstin: "GSTIN",
            customer: "Customer",
            supplier: "Supplier",
          }}
          on={setRecord}
        />
      )}
    </>
  );
}
export function Editor({
  record: r,
  data,
  send,
  screen,
  clear,
}: Props & { record: Row | undefined; screen: number; clear: () => void }) {
  const { online } = useOfflineSyncState();
  const [newUnit, setNewUnit] = useState(""), [inline, show] = useState(false);
  const [newBrand, setNewBrand] = useState(""), [showBrand, setShowBrand] = useState(false);
  const [showCategory, setShowCategory] = useState(false);
  const [kind, setKind] = useState(r?.kind || "raw"),
    [category, setCategory] = useState(r?.category_id),
    [tax, setTax] = useState(r?.gst_status || "unregistered"),
    [copy, setCopy] = useState(false),
    [lookup, setLookup] = useState(""),
    [limit, setLimit] = useState(r?.credit_limit);
  const items = screen === 1,
    locked = !!r?.posted;
  const specs = obj<Values>(r?.specs ?? {}),
    assets = obj<Values>(r?.dimensions ?? {});
  const fields = data.attributes?.filter((a) => a.category_id === category) ?? [];
  const dues = obj<{ number: string; side: string; balance: string }[]>(r?.dues ?? []);
  const addresses = obj<Values[]>(r?.addresses ?? []);
  const match =
    tax === "registered" &&
    lookup &&
    data.parties?.find((p) => p.gstin === lookup.toUpperCase() && p.id !== r?.id);
  function submit(e: React.FormEvent<HTMLFormElement>) {
    const f = formData(e);
    const address = (prefix: string, kind: string) =>
      f[prefix + "line1"]
        ? [
            {
              kind,
              line1: f[prefix + "line1"],
              city: f[prefix + "city"],
              stateCode: f[prefix + "state_code"],
              pinCode: f[prefix + "pin_code"],
            },
          ]
        : [];
    const payload = items
      ? {
          sku: f.sku,
          kind,
          tracking: kind === "service" ? "none" : (f.tracking ?? r?.tracking),
          baseUnitId: f.baseUnitId ?? r?.base_unit_id,
          categoryId: f.categoryId || null,
          brandId: f.brandId || null,
          barcode: f.barcode || null,
          image: f.image || null,
          drawing: f.drawing || null,
          active: !f.archive,
          specs: {
            ...specs,
            ...Object.fromEntries(fields.map((a) => [a.key_name, f["spec-" + a.key_name]])),
          },
        }
      : {
          code: f.code || null,
          customer: !!f.customer,
          supplier: !!f.supplier,
          gstStatus: tax,
          gstin: f.gstin || null,
          phone: f.phone || null,
          email: f.email || null,
          creditDays: f.creditDays ? Number(f.creditDays) : null,
          creditLimit: f.creditLimit || null,
          addresses: [
            ...address("billing", "billing"),
            ...address(copy ? "billing" : "shipping", "shipping"),
          ],
        };
    attempt(
      send(
        items ? "masters/items" : "masters/parties",
        { ...payload, name: f.name, id: r?.id },
        r?.version,
      ).then(clear),
    );
  }
  return (
    <div className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#0F172A]">
          {r ? "Edit " + r.name : items ? "New item" : "New contact"}
        </h2>
        {items && online && !locked && (
          <button
            className="inline-flex min-h-[38px] items-center rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-[13px] font-semibold text-[#0057A8] hover:bg-[#EFF6FF] cursor-pointer"
            type="button"
            onClick={() => show(!inline)}
          >
            {inline ? "Cancel unit" : "+ New unit"}
          </button>
        )}
      </div>
      {items && online && !locked && inline && (
        <QuickCreateModal title="Create base unit" onClose={() => show(false)}>
          <NewUnit send={send} onDone={(id) => { setNewUnit(id); show(false); }} />
        </QuickCreateModal>
      )}
      {items && online && !locked && showCategory && (
        <QuickCreateModal title="Create category / sub-category" onClose={() => setShowCategory(false)}>
          <NewNode
            kind="category"
            parents={data.categories.filter((a) => !a.archived_at)}
            send={send}
            onDone={(id) => { setCategory(id); setShowCategory(false); }}
            onCancel={() => setShowCategory(false)}
          />
        </QuickCreateModal>
      )}
      {items && online && !locked && showBrand && (
        <QuickCreateModal title="Create brand" onClose={() => setShowBrand(false)}>
          <NewNode
            kind="brand"
            send={send}
            onDone={(id) => { setNewBrand(id); setShowBrand(false); }}
            onCancel={() => setShowBrand(false)}
          />
        </QuickCreateModal>
      )}
      <form className="space-y-4" onSubmit={submit}>
      <div className={grid}>
        <Field k="name" label={items ? "Name" : "Display name"} initial={r?.name} />
        {items ? (
          <>
            <Field k="sku" label="SKU" initial={r?.sku} />
            <Field
              k="kind"
              label="Type"
              initial={kind}
              on={setKind}
              options={[
                "raw",
                ...(kind === "raw_material" || kind === "semi_finished" ? [kind] : []),
                "semi-finished",
                "finished",
                "resale",
                "consumable",
                "spare",
                "packaging",
                "scrap",
                "tool",
                "service",
              ]}
            />
            <Field
              key={data.units.some((u) => u.id === newUnit) ? newUnit : "existing"}
              k="baseUnitId"
              label="Base unit"
              options={[
                ...data.units,
                ...(online && !locked ? [{ id: "__new__", name: "+ Create new unit" } as Row] : []),
              ]}
              initial={newUnit || r?.base_unit_id}
              on={(val) => {
                if (val === "__new__") {
                  show(true);
                  setNewUnit("");
                }
              }}
              disabled={locked}
            />
            {kind !== "service" && (
              <Field
                k="tracking"
                label="Tracking"
                options={["none", "lot", "serial"]}
                initial={r?.tracking ?? "none"}
                disabled={locked}
              />
            )}
            <Field
              key={data.categories.some((a) => a.id === category) ? category : "existing-category"}
              k="categoryId"
              label="Category"
              options={[
                ...data.categories.filter((a) => !a.archived_at || a.id === category),
                ...(online && !locked ? [{ id: "__new__", name: "+ Create new category" } as Row] : []),
              ]}
              initial={category}
              on={(val) => {
                if (val === "__new__") {
                  setShowCategory(true);
                  setCategory("");
                } else {
                  setCategory(val);
                }
              }}
              optional
            />
            <Field
              key={data.brands.some((a) => a.id === newBrand) ? newBrand : "existing-brand"}
              k="brandId"
              label="Brand"
              options={[
                ...data.brands.filter((a) => !a.archived_at || a.id === r?.brand_id),
                ...(online && !locked ? [{ id: "__new__", name: "+ Create new brand" } as Row] : []),
              ]}
              initial={newBrand || r?.brand_id}
              on={(val) => {
                if (val === "__new__") {
                  setShowBrand(true);
                  setNewBrand("");
                }
              }}
              optional
            />
            <Field k="barcode" label="Barcode" initial={r?.barcode} optional />
            <Field k="image" label="Image URL" type="url" initial={assets.image} optional />
            <Field
              k="drawing"
              label="Drawing URL"
              type="url"
              initial={assets.drawing}
              optional
            />
            {fields.map((a) => (
              <Field
                key={a.id}
                k={"spec-" + a.key_name}
                label={a.label + (a.unit_hint ? " · " + a.unit_hint : "")}
                initial={specs[a.key_name!]}
                optional={!a.required}
                type={
                  a.data_type === "number" ? "number" : a.data_type === "date" ? "date" : "text"
                }
                {...(a.data_type === "select"
                  ? { options: obj<string[]>(a.allowed_values) }
                  : a.data_type === "boolean"
                    ? { options: ["true", "false"] }
                    : {})}
              />
            ))}
            {r && <Toggle k="archive" label="Archive after stock and obligations clear" />}
          </>
        ) : (
          <>
            <Field k="code" label="Contact code" initial={r?.code} optional />
            <Toggle k="customer" label="Customer" initial={!!r?.customer} />
            <Toggle k="supplier" label="Supplier" initial={!!r?.supplier} />
            <Field
              k="gstStatus"
              label="GST status"
              options={["registered", "unregistered", "exempt"]}
              initial={tax}
              on={setTax}
            />
            {tax === "registered" && (
              <Field k="gstin" label="GSTIN" initial={r?.gstin} on={setLookup} />
            )}
            <Field k="email" type="email" label="Email" initial={r?.email} optional />
            <Field k="phone" type="tel" label="Phone" initial={r?.phone} optional />
            <Field
              k="creditDays"
              type="number"
              step="1"
              label="Credit days · online"
              initial={r?.credit_days}
              optional
              disabled={!online}
            />
            <Field
              k="creditLimit"
              type="number"
              step="0.01"
              label="Credit limit (₹) · online"
              initial={limit}
              on={setLimit}
              optional
              disabled={!online}
            />
          </>
        )}
      </div>
      {locked && (
        <p>
          Posting history locks the base unit and tracking.{" "}
          <Link
            className="text-[#0057A8] underline"
            href={"/app/i02-history?q=" + encodeURIComponent(r!.sku)}
          >
            View history
          </Link>
        </p>
      )}
      {!items && (
        <>
          {match && (
            <p role="alert">
              Existing GSTIN · {match.name}. Select that contact in the register below.
            </p>
          )}
          <Toggle label="Copy billing address to delivery" k="copy" on={setCopy} />
          {(copy ? ["billing"] : ["billing", "shipping"]).map((k) => (
            <fieldset key={k} className={grid}>
              <legend className="mb-2 font-semibold capitalize">{k} address</legend>
              {Object.entries({
                line1: "Street",
                city: "City",
                state_code: "State code",
                pin_code: "PIN",
              }).map(([field, label]) => (
                <Field
                  key={field}
                  k={k + field}
                  label={label}
                  initial={addresses.find((a) => a.kind === k)?.[field]}
                  optional
                />
              ))}
            </fieldset>
          ))}
          {["AR", "AP"].map((side) => {
            const docs = dues.filter((d) => d.side === side),
              balance = docs.reduce((sum, d) => sum.plus(d.balance), new Decimal(0));
            return (
              <p key={side}>
                {side === "AR" ? "Receivable" : "Payable"} · {money(balance.toString())}{" "}
                {docs.map((d) => d.number).join(", ")}{" "}
                {side === "AR" && limit && balance.gt(limit) && (
                  <strong className="text-[#D32F2F]">Above credit limit</strong>
                )}
              </p>
            );
          })}
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <Primary disabled={!online && !!r}>{items ? "Save item" : "Save contact"}</Primary>
        <button className={button} type="button" onClick={clear}>
          {r ? "Cancel edit" : "Clear"}
        </button>
      </div>
      </form>
    </div>
  );
}

function QuickCreateModal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="animate-ds-fade fixed inset-0 z-[80] flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="animate-ds-pop w-full max-w-md rounded-[22px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-[var(--shadow-popover)] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-[17px] font-bold tracking-[-0.02em] text-[#0F172A]">{title}</h3>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-[10px] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function NewNode({
  kind,
  parents,
  send,
  onDone,
  onCancel,
}: {
  kind: "brand" | "category";
  parents?: Row[];
  send: Props["send"];
  onDone?: (id: string) => void;
  onCancel?: () => void;
}) {
  const isCategory = kind === "category";
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        const f = formData(e);
        attempt(
          send("masters/taxonomy", {
            id: crypto.randomUUID(),
            name: f.name,
            kind,
            parentId: isCategory ? f.parentId || null : null,
            active: true,
          }).then((result) => onDone?.(result.id)),
        );
      }}
    >
      <div className="min-w-[200px] flex-1">
        <Field k="name" label={isCategory ? "New category / sub-category name" : "New brand name"} />
      </div>
      {isCategory && parents && parents.length > 0 && (
        <div className="min-w-[180px] flex-1">
          <Field k="parentId" label="Parent category (optional)" options={parents} optional />
        </div>
      )}
      <div className="flex gap-2">
        <Primary>{isCategory ? "Create category" : "Create brand"}</Primary>
        {onCancel && (
          <button className={button} type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export function NewUnit({send,onDone}:{send:Props["send"],onDone?:(id:string)=>void}){return (        <form
          className={panel}
          onSubmit={(e) => {
            const f = formData(e);
            attempt(send("masters/units", { ...f, places: Number(f.places) }).then(result=>onDone?.(result.id)));
          }}
        >
          <h2 className="font-semibold">New unit</h2>
          <div className={grid}>
            <Field k="name" label="Unit name" />
            <Field k="symbol" label="Symbol" />
            <Field k="places" label="Precision (0–6)" type="number" step="1" initial="0" />
          </div>
          <button className={button}>Add unit</button>
        </form>)}
