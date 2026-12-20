"use client";
import { useState, useRef, type ReactNode } from "react";
import { useOfflineSyncState } from "@/components/sync-centre";
import Decimal from "decimal.js";
export type Values = Record<string, string>;
export type Row = {
  [key: string]: string | undefined;
  id: string;
  name: string;
  version: string;
  sku: string;
  code: string;
  symbol: string;
};
export const obj = <T,>(value: unknown) => value as T;
export type Data = {
  items: Row[];
  categories: Row[];
  brands: Row[];
  attributes: Row[];
  units: Row[];
  groups: Row[];
  parties: Row[];
  employees: Row[];
  locations: Row[];
  warehouses: Row[];
  tiers: Row[];
  conversions: Row[];
  reorderRules: Row[];
  openings: Row[];
};
export type Payload = Record<string, unknown>;
export type Result = {
  id: string;
  review: string;
  documents?: { number: string; onHand?: string }[];
  number?: string;
  price?: { rate: string; name: string };
  batchId: string;
  digest: string;
  mappingHash: string;
  committed?: boolean;
  imported?: number;
  rows?: { row: number; error: string; skipped?: boolean; raw: Values; review?: Values }[];
  totals?: { label: string; qty: string; value: string }[];
  sheets?: { sheet: string; headers: string[]; sample: string[][] }[];
};
export type Submit = (
  path: string,
  body: Payload,
  version?: string,
  preview?: boolean,
) => Promise<Result>;
export type Props = { data: Data; send: Submit };
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
export const money = (s?: string) =>
  s == null ? "—" : "₹" + new Decimal(s).toFixed(2).replace(/\B(?=(\d{2})*\d{3}\.)/g, ",");
export const input =
  "mt-1.5 block w-full min-w-0 rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 text-[14px] sm:text-[15px] font-medium text-[#1E293B] h-11 focus:border-[#0057A8] focus:outline-none focus:ring-4 focus:ring-[#0057A8]/12 disabled:bg-[#F8FAFC] disabled:text-[#64748B]";
export const panel =
  "rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] space-y-4 min-w-0";
export const grid = "grid gap-4 sm:grid-cols-2 xl:grid-cols-3";
export const button =
  "inline-flex items-center justify-center min-h-[44px] rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#1E293B] shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-[#F8FAFC] hover:border-[#CBD5E1] disabled:opacity-50 cursor-pointer";
export function Primary({
  children,
  disabled = false,
}: {
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      disabled={disabled}
      className="inline-flex items-center justify-center min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] disabled:opacity-50 cursor-pointer"
    >
      {children}
    </button>
  );
}
export function formData(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Values;
}
export function Field({
  label,
  k,
  initial,
  options,
  optional = false,
  type = "text",
  on,
  disabled = false,
  step = "0.000001",
}: {
  label: string;
  k: string;
  initial?: unknown;
  options?: (string | Row)[];
  optional?: boolean;
  type?: string;
  on?: (v: string) => void;
  disabled?: boolean;
  step?: string;
}) {
  const [search, filter] = useState("");
  const searchable = options && options.length > 8 && typeof options[0] !== "string";
  const attrs = {
    name: k,
    defaultValue: String(initial ?? ""),
    required: !optional,
    className: input,
    disabled,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => on?.(e.target.value),
  };
  return (
    <div className="min-w-0">
      {searchable && (
        <input
          className={input}
          aria-label={"Search " + label}
          placeholder={"Search " + label}
          disabled={disabled}
          type="search"
          value={search}
          onChange={(e) => filter(e.target.value)}
        />
      )}
      <label className="block min-w-0 text-[13px] font-bold text-[#0F172A]">
        {label}
        {!optional && " *"}
        {options ? (
          <select {...attrs}>
            <option value="">Select…</option>
            {options.map((o) =>
              typeof o === "string" ? (
                <option key={o}>{o}</option>
              ) : (
                <option
                  hidden={
                    !!search &&
                    ![o.code, o.sku, o.name, o.symbol]
                      .join(" ")
                      .toLowerCase()
                      .includes(search.toLowerCase())
                  }
                  value={o.id}
                  key={o.id}
                >
                  {[o.sku || o.code, o.name || o.symbol || o.number].filter(Boolean).join(" · ")}
                </option>
              ),
            )}
          </select>
        ) : (
          <input
            {...attrs}
            type={type}
            {...(type === "number" ? { min: "0", step, inputMode: "decimal" as const } : {})}
          />
        )}
      </label>
    </div>
  );
}
export function Toggle({
  label,
  k,
  initial = false,
  on,
}: {
  label: string;
  k: string;
  initial?: boolean;
  on?: (v: boolean) => void;
}) {
  return (
    <label className="flex min-h-[44px] items-center gap-2.5 text-[14px] font-medium text-[#1E293B] cursor-pointer">
      <input
        type="checkbox"
        name={k}
        defaultChecked={initial}
        onChange={(e) => on?.(e.target.checked)}
        className="h-4 w-4 rounded"
      />
      {label}
    </label>
  );
}
export function Register({
  rows,
  columns,
  on,
}: {
  rows: Row[];
  columns: Record<string, string>;
  on?: (r: Row) => void;
}) {
  const [search, setSearch] = useState("");
  const visible = rows.filter((r) =>
    Object.keys(columns).some((k) =>
      String(r[k] ?? "")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    ),
  );
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <strong className="text-[16px] font-bold tracking-[-0.02em] text-[#0F172A]">
          Records ({visible.length})
        </strong>
        <label className="w-full text-[13px] font-bold text-[#0F172A] sm:w-72">
          Search records
          <input
            className={input}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      {!visible.length && (
        <p className="rounded-[14px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-[14px] font-medium text-[#64748B]">
          {rows.length ? "No matches. Try another search." : "No records yet."}
        </p>
      )}
      {visible.map((r, i) => (
        <div
          key={r.id || i}
          className="flex flex-wrap items-center gap-4 border-t border-[#E2E8F0] pt-4 tabular-nums"
        >
          {Object.entries(columns).map(([k, label]) => (
            <div key={k} className="min-w-24 flex-1 break-words">
              <div className="text-[12px] font-bold uppercase tracking-[0.03em] text-[#64748B]">
                {label}
              </div>
              <span className="text-[14px] font-medium text-[#1E293B]">
                {String(r[k] ?? "—")}
              </span>
            </div>
          ))}
          {on && (
            <button
              type="button"
              className={button}
              onClick={() => {
                on(r);
                document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" });
                window.scrollTo(0, 0);
              }}
            >
              Edit
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
export function Summary({ result }: { result: Result }) {
  return (
    <section
      className="rounded-[16px] border border-[#A7F3D0] bg-[#ECFDF5] p-5 text-[14px] font-medium text-[#11664D] space-y-1.5"
      role="status"
    >
      {result.batchId && (
        <p className="break-all font-semibold">
          Batch {result.batchId} {result.committed && "· " + result.imported + " imported"}
        </p>
      )}
      {result.totals?.map((t) => (
        <p key={t.label} className="break-words tabular-nums">
          {t.label} · {Number(t.qty) > 0 && new Decimal(t.qty).toString() + " · "}
          {money(t.value)}
        </p>
      ))}
      {result.documents?.map((d) => (
        <p key={d.number} className="font-semibold">
          {d.number} {d.onHand && "· On hand " + d.onHand}
        </p>
      ))}
      {result.price && (
        <p className="font-semibold">
          {result.price.name} ·{" "}
          {result.price.rate ? money(result.price.rate) : "Enter a rate at trade entry"}
        </p>
      )}
      {result.number}
    </section>
  );
}
export async function request(path: string, body?: Payload, key?: string, version?: string) {
  const res = await fetch("/api/v1/" + path, {
    cache: "no-store",
    ...(body
      ? {
          method: /^(items|categories|catalog\/nodes|employees)\//.test(path) ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": key ?? crypto.randomUUID(),
            ...(version ? { "If-Match": version } : {}),
          },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const out = await res.json();
  if (!res.ok) {
    const issue = Object.entries(out.errors?.fieldErrors ?? {})[0];
    if (issue) document.getElementsByName(issue[0])[0]?.focus();
    throw new Error(issue ? issue.join(" — ") : out.message || "Request failed");
  }
  return out;
}
export function useSend(refresh: () => void) {
  const last = useRef({ hash: "", key: "" }),
    [error, setError] = useState(""),
    [result, setResult] = useState<Result>(),
    [busy, setBusy] = useState(false);
  const { online } = useOfflineSyncState();
  const send: Submit = async (path, body, version, preview) => {
    const hash = JSON.stringify([path, body, version]);
    if (last.current.hash !== hash) last.current = { hash, key: crypto.randomUUID() };
    setBusy(true);
    setError("");
    setResult(undefined);
    try {
      const value = await request(path, body, last.current.key, version);
      if (!preview) {
        setResult(value);
        refresh();
      }
      last.current.hash = "";
      return value;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connection lost. Retry unchanged.");
      throw e;
    } finally {
      setBusy(false);
    }
  };
  return { send, online, busy, error, result };
}
export const attempt = (p: Promise<unknown>) => {
  void p.catch(() => undefined);
};
