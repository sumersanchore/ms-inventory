"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Opt { id: string; sku: string; name: string; tracking: string }
interface Asset { key_id: string; tag: string; item_name: string; condition: string; holder_name: string | null; due_on: string | null; next_service: string | null }

export default function AssetRegisterPage() {
  const toast = useToast();
  const [items, setItems] = useState<Opt[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [itemId, setItemId] = useState("");
  const [tag, setTag] = useState("");
  const [nextService, setNextService] = useState("");

  const load = useCallback(async () => {
    const [tr, br] = await Promise.all([fetch("/api/v1/tools"), fetch("/api/v1/meta/bootstrap")]);
    const tj = (await tr.json()) as { assets?: Asset[] };
    const bj = (await br.json()) as { items?: Opt[] };
    setAssets(tj.assets ?? []);
    const serialItems = (bj.items ?? []).filter((i) => i.tracking === "serial");
    setItems(serialItems);
    if (serialItems[0] && !itemId) setItemId(serialItems[0].id);
  }, [itemId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/tools", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "register", itemId, tag, nextService: nextService || undefined }) });
    const j = (await res.json()) as { ok?: boolean; message?: string };
    if (!res.ok || !j.ok) { toast.error("Registration failed", j.message); return; }
    toast.success("Serialized tool registered", tag);
    setTag("");
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="T01" title="Asset & tool register" subtitle="Register unique serialized tools (requires a serial-tracked item with 0 dp base unit)." offlineMode="Online" />
      <form onSubmit={submit} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-4">
        <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className="ds-control text-[14px]">
          <option value="">Select serial-tracked item...</option>
          {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}
        </select>
        <input required value={tag} onChange={(e) => setTag(e.target.value.toUpperCase())} placeholder="Asset tag e.g. DRL-001" className="ds-control font-mono text-[14px]" />
        <input type="date" value={nextService} onChange={(e) => setNextService(e.target.value)} className="ds-control text-[14px]" />
        <button type="submit" disabled={!itemId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Register asset</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">Tag</th><th className="px-5 py-3.5">Tool</th><th className="px-5 py-3.5">Condition</th><th className="px-5 py-3.5">Holder</th><th className="px-5 py-3.5">Due / Service</th></tr></thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {assets.length === 0 ? <tr><td colSpan={5} className="px-5 py-10 text-center font-medium text-[#64748B]">No serialized tools registered yet.</td></tr> : assets.map((a) => (
              <tr key={a.key_id} className="hover:bg-[#F8FAFC] transition-colors">
                <td className="px-5 py-3.5 font-mono text-[12px] font-medium">{a.tag}</td>
                <td className="px-5 py-3.5">{a.item_name}</td>
                <td className="px-5 py-3.5"><StatusPill tone={a.condition === "good" ? "success" : a.condition === "checked_out" ? "primary" : "danger"}>{a.condition}</StatusPill></td>
                <td className="px-5 py-3.5">{a.holder_name ?? "In crib"}</td>
                <td className="px-5 py-3.5">{a.due_on ?? a.next_service ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
