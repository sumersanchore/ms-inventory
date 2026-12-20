"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill, formatInr } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Asset { key_id: string; tag: string; item_name: string; condition: string }
interface Service { id: string; tag: string; service_type: string; result: string; cost: string; vendor_name: string | null; performed_at: string }

export default function ToolMaintenancePage() {
  const toast = useToast();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [keyId, setKeyId] = useState("");
  const [serviceType, setServiceType] = useState("repair");
  const [result, setResult] = useState<"pass" | "fail" | "retired">("pass");
  const [cost, setCost] = useState("0");
  const [vendorName, setVendorName] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/tools");
    const j = (await r.json()) as { assets?: Asset[]; services?: Service[] };
    setAssets(j.assets ?? []);
    setServices(j.services ?? []);
    if (j.assets?.[0] && !keyId) setKeyId(j.assets[0].key_id);
  }, [keyId]);

  useScheduledLoad(load);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/tools", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "service", keyId, serviceType, result, cost, vendorName }) });
    const j = (await res.json()) as { ok?: boolean; condition?: string; message?: string };
    if (!res.ok || !j.ok) { toast.error("Service save failed", j.message); return; }
    toast.success("Service result recorded", `Tool condition: ${j.condition}`);
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader screenId="T04" title="Tool maintenance" subtitle="Restore damaged tools to availability only after an online service pass." offlineMode="Evidence" />
      <form onSubmit={submit} className="grid gap-3 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[var(--shadow-card)] sm:grid-cols-2 xl:grid-cols-3">
        <select required value={keyId} onChange={(e) => setKeyId(e.target.value)} className="ds-control text-[14px]">{assets.map((a) => <option key={a.key_id} value={a.key_id}>{a.tag} ({a.condition})</option>)}</select>
        <select value={serviceType} onChange={(e) => setServiceType(e.target.value)} className="ds-control text-[14px]"><option value="repair">Repair</option><option value="calibration">Calibration</option><option value="inspection">Inspection</option><option value="retirement">Retirement</option></select>
        <select value={result} onChange={(e) => setResult(e.target.value as typeof result)} className="ds-control text-[14px]"><option value="pass">Pass (restore)</option><option value="fail">Fail (keep locked)</option><option value="retired">Retire permanently</option></select>
        <input type="number" step="0.01" min="0" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="Cost (₹)" className="ds-control text-[14px]" />
        <input value={vendorName} onChange={(e) => setVendorName(e.target.value)} placeholder="Service vendor" className="ds-control text-[14px]" />
        <button type="submit" disabled={!keyId} className="min-h-[44px] rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer disabled:opacity-50">Save result</button>
      </form>
      <div className="ds-table-wrap">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]"><tr><th className="px-5 py-3.5">Tag</th><th className="px-5 py-3.5">Type</th><th className="px-5 py-3.5">Result</th><th className="px-5 py-3.5 text-right">Cost</th><th className="px-5 py-3.5">Vendor</th></tr></thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {services.length === 0 ? <tr><td colSpan={5} className="px-5 py-10 text-center font-medium text-[#64748B]">No maintenance records yet.</td></tr> : services.map((s) => (
              <tr key={s.id} className="hover:bg-[#F8FAFC] transition-colors"><td className="px-5 py-3.5 font-mono text-[12px]">{s.tag}</td><td className="px-5 py-3.5">{s.service_type}</td><td className="px-5 py-3.5"><StatusPill tone={s.result === "pass" ? "success" : "danger"}>{s.result}</StatusPill></td><td className="px-5 py-3.5 text-right tabular-nums">{formatInr(s.cost)}</td><td className="px-5 py-3.5">{s.vendor_name ?? "—"}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
