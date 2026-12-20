"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import { PageHeader, StatusPill } from "@/components/primitives";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { useOfflineSyncState } from "@/components/sync-centre";
import { useToast } from "@/components/toast-provider";

interface PartyRow {
  id: string;
  name: string;
  customer: boolean;
  supplier: boolean;
  gstin: string | null;
  phone: string | null;
  email: string | null;
  credit_days: number | null;
}

export default function PartiesPage() {
  const toast = useToast();
  const { online } = useOfflineSyncState();
  const [rows, setRows] = useState<PartyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [name, setName] = useState("");
  const [customer, setCustomer] = useState(true);
  const [supplier, setSupplier] = useState(true);
  const [gstin, setGstin] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [creditDays, setCreditDays] = useState("30");
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [stateCode, setStateCode] = useState("MH");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/v1/masters/parties");
      const j = (await r.json()) as { parties?: PartyRow[] };
      setRows(j.parties ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useScheduledLoad(load);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!customer && !supplier) { toast.error("Select at least one role."); return; }
    const payload = { name, customer, supplier, gstin, phone, email, creditDays: Number(creditDays), addressLine1, city, stateCode };
    if (!online) {
      toast.warning("Reconnect to save. Offline storage is unavailable.");
      return;
    }
    const res = await fetch("/api/v1/masters/parties", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (!res.ok) { toast.error("Could not save contact"); return; }
    toast.success("Contact saved", name);
    setName("");
    setGstin("");
    setPhone("");
    setEmail("");
    setDrawerOpen(false);
    void load();
  }

  const columns: ColumnDef<PartyRow>[] = [
    { key: "name", header: "Party Name", sortable: true, sortValue: (r) => r.name, csvValue: (r) => r.name, render: (r) => <span className="font-medium">{r.name}</span> },
    {
      key: "role",
      header: "Role",
      csvValue: (r) => [r.customer ? "Customer" : "", r.supplier ? "Supplier" : ""].filter(Boolean).join("/"),
      render: (r) => (
        <div className="flex gap-1">
          {r.customer && <StatusPill tone="primary">Customer</StatusPill>}
          {r.supplier && <StatusPill tone="warning">Supplier</StatusPill>}
        </div>
      ),
    },
    { key: "gstin", header: "GSTIN", csvValue: (r) => r.gstin ?? "", render: (r) => <span className="font-mono text-[12px]">{r.gstin ?? "—"}</span> },
    { key: "phone", header: "Phone", hideOnMobile: true, csvValue: (r) => r.phone ?? "", render: (r) => r.phone ?? "—" },
    { key: "credit", header: "Credit Days", align: "right", csvValue: (r) => r.credit_days ?? 0, render: (r) => `${r.credit_days ?? 0} d` },
    { key: "stmt", header: "", align: "right", render: (r) => <Link href={`/app/f03-statement?partyId=${r.id}`} className="text-[12px] font-medium text-[#0859B6] hover:underline">Statement</Link> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        screenId="M08"
        title="Customers & suppliers"
        subtitle="Unified contacts for purchasing, sales, job work processors, and party statements."
        offlineMode="Queue"
        actions={
          <button type="button" onClick={() => setDrawerOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">
            <Plus className="h-4 w-4" /> New contact
          </button>
        }
      />
      <DataTable rows={rows} columns={columns} loading={loading} exportName="ms-inventory-contacts" emptyTitle="No contacts yet" emptyDescription="Add your first customer, supplier, or job work processor." />

      {drawerOpen && (
        <div className="fixed inset-0 z-[75] flex justify-end bg-[#14263D]/35" onClick={() => setDrawerOpen(false)}>
          <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-md flex-col bg-white shadow-xl">
            <div className="flex h-[60px] items-center justify-between border-b border-[#E1E7EF] px-5">
              <h2 className="text-[16px] font-semibold">New contact (M08)</h2>
              <button type="button" onClick={() => setDrawerOpen(false)} className="rounded p-1.5 hover:bg-slate-100"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div>
                <label className="block text-[13px] font-medium">Business / party name *</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
              </div>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={customer} onChange={(e) => setCustomer(e.target.checked)} /> Customer</label>
                <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={supplier} onChange={(e) => setSupplier(e.target.checked)} /> Supplier</label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[13px] font-medium">GSTIN</label>
                  <input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} maxLength={15} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" />
                </div>
                <div>
                  <label className="block text-[13px] font-medium">Credit days</label>
                  <input type="number" min={0} value={creditDays} onChange={(e) => setCreditDays(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px] tabular-nums" />
                </div>
                <div>
                  <label className="block text-[13px] font-medium">Phone</label>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
                </div>
                <div>
                  <label className="block text-[13px] font-medium">Email</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[13px] font-medium">Address</label>
                  <input value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
                </div>
                <div>
                  <label className="block text-[13px] font-medium">City</label>
                  <input value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
                </div>
                <div>
                  <label className="block text-[13px] font-medium">State code</label>
                  <input maxLength={2} value={stateCode} onChange={(e) => setStateCode(e.target.value.toUpperCase())} className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E1E7EF] p-4">
              <button type="button" onClick={() => setDrawerOpen(false)} className="h-10 rounded-[6px] border border-[#E1E7EF] px-4 text-[13px]">Cancel</button>
              <button type="submit" className="h-10 rounded-[6px] bg-[#0859B6] px-5 text-[13px] font-medium text-white">{online ? "Save contact" : "Save on device"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
