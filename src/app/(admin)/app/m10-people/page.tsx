"use client";

import React, { useCallback, useState } from "react";
import { useScheduledLoad } from "@/hooks/use-scheduled-load";
import { PageHeader, StatusPill } from "@/components/primitives";
import { useToast } from "@/components/toast-provider";

interface Emp { id: string; code: string; name: string; department: string | null; designation: string | null; phone: string | null; active_tools: number }

export default function EmployeesPage() {
  const toast = useToast();
  const [rows, setRows] = useState<Emp[]>([]);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("Production");
  const [designation, setDesignation] = useState("");
  const [phone, setPhone] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/v1/masters/employees");
    const j = (await r.json()) as { employees?: Emp[] };
    setRows(j.employees ?? []);
  }, []);

  useScheduledLoad(load);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/masters/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, name, department, designation, phone }),
    });
    if (!res.ok) { toast.error("Failed to save employee"); return; }
    toast.success("Employee saved", "Custody record only — no login issued.");
    setCode("");
    setName("");
    setDesignation("");
    setPhone("");
    void load();
  }

  return (
    <div className="space-y-5">
      <PageHeader screenId="M10" title="Employees & departments" subtitle="Employees are operational custody records for tools and internal issues (no user logins)." offlineMode="Online" />
      <form onSubmit={save} className="grid gap-3 rounded-[6px] border border-[#E1E7EF] bg-white p-5 sm:grid-cols-3 lg:grid-cols-6">
        <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="EMP-01" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[13px]" />
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="h-10 sm:col-span-2 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Department" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <input value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="Role" className="h-10 rounded-[6px] border border-[#E1E7EF] px-3 text-[13px]" />
        <button type="submit" className="h-10 rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white">Save employee</button>
      </form>
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#E1E7EF] bg-[#F5F7FA] text-[12px] uppercase text-[#526579]">
            <tr><th className="px-4 py-2.5">Code</th><th className="px-4 py-2.5">Name</th><th className="px-4 py-2.5">Department</th><th className="px-4 py-2.5">Designation</th><th className="px-4 py-2.5 text-right">Active Tools</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E1E7EF]">
            {rows.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-[#526579]">No employees added yet.</td></tr> : rows.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-2.5 font-mono text-[12px]">{e.code}</td>
                <td className="px-4 py-2.5 font-medium">{e.name}</td>
                <td className="px-4 py-2.5">{e.department ?? "—"}</td>
                <td className="px-4 py-2.5">{e.designation ?? "—"}</td>
                <td className="px-4 py-2.5 text-right"><StatusPill tone={e.active_tools > 0 ? "warning" : "neutral"}>{e.active_tools}</StatusPill></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
