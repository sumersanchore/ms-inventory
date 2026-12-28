"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Decimal from "decimal.js";
import { Plus, Search, Pencil, X, Users } from "lucide-react";
import { useOfflineSyncState } from "@/components/sync-centre";
import {
  grid,
  panel,
  button,
  Field,
  Toggle,
  Primary,
  attempt,
  formData,
  money,
  obj,
  type Row,
  type Props,
  type Values,
} from "./common";
import { ItemModule } from "./item-module";

export function Masters({ data, send, screen }: Props & { screen: number }) {
  if (screen === 1) {
    return <ItemModule data={data} send={send} />;
  }
  return <ContactsModule data={data} send={send} screen={screen} />;
}

function ContactsModule({ data, send, screen }: Props & { screen: number }) {
  const { online } = useOfflineSyncState();
  const [record, setRecord] = useState<Row>();
  const [open, setOpen] = useState(() => data.parties.length === 0);
  const [reset, setReset] = useState(0);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "customer" | "supplier" | "both">("all");

  const closeEditor = () => {
    setRecord(undefined);
    setReset((n) => n + 1);
    if (data.parties.length > 0) setOpen(false);
  };

  const openNew = () => {
    setRecord(undefined);
    setReset((n) => n + 1);
    setOpen(true);
  };

  const openEdit = (p: Row) => {
    setRecord(p);
    setOpen(true);
  };

  const counts = useMemo(() => {
    let customer = 0;
    let supplier = 0;
    let both = 0;
    for (const p of data.parties) {
      if (p.customer && p.supplier) both++;
      if (p.customer) customer++;
      if (p.supplier) supplier++;
    }
    return { all: data.parties.length, customer, supplier, both };
  }, [data.parties]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.parties.filter((p) => {
      if (roleFilter === "customer" && !p.customer) return false;
      if (roleFilter === "supplier" && !p.supplier) return false;
      if (roleFilter === "both" && !(p.customer && p.supplier)) return false;
      if (!q) return true;
      return [p.name, p.code, p.phone, p.email, p.gstin]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [data.parties, roleFilter, search]);

  const inlineEmpty = data.parties.length === 0 && !record;

  return (
    <div className="space-y-5 min-w-0">
      {inlineEmpty && (
        <Editor key={"empty-" + reset} {...{ data, send, screen, clear: closeEditor, record }} />
      )}

      {!inlineEmpty && open && (
        <div
          className="animate-ds-fade fixed inset-0 z-[70] flex justify-end bg-[#141517]/45 backdrop-blur-[2px]"
          onClick={closeEditor}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={record ? `Edit ${record.name}` : "New contact"}
            onClick={(e) => e.stopPropagation()}
            className="h-full w-full max-w-2xl overflow-y-auto border-l border-[#E2E2DD] bg-[#FAFAF8] p-4 shadow-[var(--shadow-popover)] sm:p-6"
          >
            <div className="mb-3 flex justify-end">
              <button
                type="button"
                aria-label="Close contact form"
                onClick={closeEditor}
                className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-white border border-[#E2E2DD] text-[#5A5F66] hover:text-[#141517] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <Editor key={record?.id ?? reset} {...{ data, send, screen, clear: closeEditor, record }} />
          </div>
        </div>
      )}

      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[18px] font-extrabold tracking-[-0.02em] text-[#141517]">
              Contacts
            </h2>
            <span className="rounded-full border border-[#E2E2DD] bg-[#FAFAF8] px-2.5 py-0.5 text-[12px] font-bold text-[#4B5057] tabular-nums">
              {visible.length}
            </span>
          </div>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[5px] bg-[#0F4C81] px-4 text-[14px] font-semibold text-white hover:bg-[#0B3A63] cursor-pointer"
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} />
            New contact
          </button>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A5F66]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, GSTIN, code…"
              aria-label="Search contacts"
              className="h-11 w-full rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] pl-10 pr-4 text-[14px] font-medium text-[#22252A] focus:border-[#0F4C81] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F4C81]/12"
            />
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter contacts">
            {(
              [
                { id: "all", label: "All", n: counts.all },
                { id: "customer", label: "Customers", n: counts.customer },
                { id: "supplier", label: "Suppliers", n: counts.supplier },
                { id: "both", label: "Both", n: counts.both },
              ] as const
            ).map((c) => {
              const active = roleFilter === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setRoleFilter(c.id)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-[12px] font-bold transition cursor-pointer ${
                    active
                      ? "border-[#0F4C81] bg-[#0F4C81] text-white"
                      : "border-[#E2E2DD] bg-white text-[#4B5057] hover:bg-[#FAFAF8]"
                  }`}
                >
                  {c.label}
                  <span
                    className={`rounded-full px-1.5 text-[10px] font-extrabold tabular-nums ${
                      active ? "bg-white/20 text-white" : "bg-[#EFEFEC] text-[#5A5F66]"
                    }`}
                  >
                    {c.n}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="rounded-[5px] border border-dashed border-[#C9C9C2] bg-[#FAFAF8] p-8 text-center">
            <Users className="mx-auto mb-2 h-8 w-8 text-[#94A3B8]" />
            <p className="text-[14px] font-bold text-[#141517]">
              {data.parties.length === 0 ? "No contacts yet" : "No matching contacts"}
            </p>
            <p className="mt-1 text-[13px] text-[#5A5F66]">
              {data.parties.length === 0
                ? "Add your customers and suppliers using the form above."
                : "Try another search or switch the filter."}
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((p) => (
              <div
                key={p.id}
                onClick={() => online && openEdit(p)}
                className="flex cursor-pointer flex-col justify-between rounded-[15px] border border-[#E2E2DD] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#93C5FD]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[15px] font-bold text-[#141517]">{p.name}</div>
                      {p.code && (
                        <div className="font-mono text-[11px] font-semibold text-[#5A5F66]">
                          {p.code}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!online}
                      aria-label={"Edit " + p.name}
                      onClick={(e) => {
                        e.stopPropagation();
                        openEdit(p);
                      }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] text-[#5A5F66] hover:bg-[#EEF3F8] hover:text-[#0F4C81] disabled:opacity-40 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {p.customer && (
                      <span className="rounded-full border border-[#C5D6E6] bg-[#EEF3F8] px-2 py-0.5 text-[10px] font-bold text-[#0F4C81]">
                        Customer
                      </span>
                    )}
                    {p.supplier && (
                      <span className="rounded-full border border-[#C5D6E6] bg-[#EEF3F8] px-2 py-0.5 text-[10px] font-bold text-[#0F4C81]">
                        Supplier
                      </span>
                    )}
                    {p.gstin && (
                      <span className="rounded-full border border-[#E2E2DD] bg-[#FAFAF8] px-2 py-0.5 font-mono text-[10px] font-bold text-[#4B5057]">
                        {p.gstin}
                      </span>
                    )}
                  </div>
                </div>
                <div className="mt-3 border-t border-[#EFEFEC] pt-2 text-[12px] text-[#5A5F66]">
                  {[p.phone, p.email].filter(Boolean).join(" · ") || "No phone or email"}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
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
        <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#141517]">
          {r ? "Edit " + r.name : items ? "New item" : "New contact"}
        </h2>
        {items && online && !locked && (
          <button
            className="inline-flex min-h-[38px] items-center rounded-[10px] border border-[#E2E2DD] bg-[#FAFAF8] px-3.5 text-[13px] font-semibold text-[#0F4C81] hover:bg-[#EEF3F8] cursor-pointer"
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
            className="text-[#0F4C81] underline"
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
                  <strong className="text-[#B42318]">Above credit limit</strong>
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

export function QuickCreateModal({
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
      className="animate-ds-fade fixed inset-0 z-[80] flex items-center justify-center bg-[#141517]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="animate-ds-pop w-full max-w-md rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5 shadow-[var(--shadow-popover)] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-[17px] font-bold tracking-[-0.02em] text-[#141517]">{title}</h3>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-[10px] text-[#5A5F66] hover:bg-[#EFEFEC] hover:text-[#141517] cursor-pointer"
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
