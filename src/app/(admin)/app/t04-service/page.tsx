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
    <div className="space-y-5">
      <PageHeader screenId="T04" title="Tool maintenance" subtitle="Restore damaged tools to availability only after an online service pass." offlineMode="Evidence" />
      <form onSubmit={submit} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-2 lg:grid-cols-6">
        <select required value={keyId} onChange={(e) => setKeyId(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]">{assets.map((a) => <option key={a.key_id} value={a.key_id}>{a.tag} ({a.condition})</option>)}</select>
        <select value={serviceType} onChange={(e) => setServiceType(e.target.value)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]"><option value="repair">Repair</option><option value="calibration">Calibration</option><option value="inspection">Inspection</option><option value="retirement">Retirement</option></select>
        <select value={result} onChange={(e) => setResult(e.target.value as typeof result)} className="h-10 rounded-[6px] border border-[#E1E7EF] bg-white px-3 text-[13px]"><option value="pass">Pass (restore)</option><option value="fail">Fail (keep locked)</option><option value="retired">Retire permanently</option></select>
        <input type="number" step="0.01" min="0" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="Cost (₹)" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <input value={vendorName} onChange={(e) => setVendorName(e.target.value)} placeholder="Service vendor" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <button type="submit" disabled={!keyId} className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Save result</button>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]"><tr><th className="px-4 py-2.5">Tag</th><th className="px-4 py-2.5">Type</th><th className="px-4 py-2.5">Result</th><th className="px-4 py-2.5 text-right">Cost</th><th className="px-4 py-2.5">Vendor</th></tr></thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {services.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-[#526579]">No maintenance records yet.</td></tr> : services.map((s) => (
              <tr key={s.id}><td className="px-4 py-2.5 font-mono text-[12px]">{s.tag}</td><td className="px-4 py-2.5">{s.service_type}</td><td className="px-4 py-2.5"><StatusPill tone={s.result === "pass" ? "success" : "danger"}>{s.result}</StatusPill></td><td className="px-4 py-2.5 text-right tabular-nums">{formatInr(s.cost)}</td><td className="px-4 py-2.5">{s.vendor_name ?? "—"}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
