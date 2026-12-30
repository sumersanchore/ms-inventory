"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ShieldCheck, Eye, EyeOff, UserPlus, Power, Activity } from "lucide-react";
import { StatusPill } from "@/components/primitives";
import { FormDrawer, ListToolbar, FieldBox } from "@/components/workspace-kit";
import { useToast } from "@/components/toast-provider";
import {
  RBAC_ACTIONS,
  RBAC_MODULES,
  ROLE_LIST,
  ROLE_PRESETS,
  setDemoRolePreview,
  type PermissionMatrix,
  type RbacAction,
  type RbacModule,
  type TeamRole,
} from "@/lib/domain/rbac";

interface TeamMember {
  id: string;
  display_name: string;
  email: string | null;
  role: TeamRole;
  permissions: PermissionMatrix;
  can_view_cost: boolean;
  active: boolean;
  has_password?: boolean;
  last_login_at?: string | null;
}

interface ActivityRow {
  id: string;
  actor_name: string;
  action: string;
  subject: string | null;
  reason: string | null;
  at_time: string;
}

function formatActionLabel(action: string): string {
  return action.replace(/[._]/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
}

export function TeamAccessManager() {
  const toast = useToast();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [saving, setSaving] = useState(false);

  // Form state
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<TeamRole>("storekeeper");
  const [canViewCost, setCanViewCost] = useState(false);
  const [permissions, setPermissions] = useState<PermissionMatrix>(ROLE_PRESETS.storekeeper.permissions);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/v1/team", { cache: "no-store" });
      const j = (await r.json()) as {
        ok?: boolean;
        message?: string;
        members?: TeamMember[];
        activity?: ActivityRow[];
      };
      if (!r.ok || j.ok === false) {
        toast.error("Could not load team members", j.message ?? `HTTP ${r.status}`);
        return;
      }
      setMembers(j.members ?? []);
      setActivity(j.activity ?? []);
    } catch {
      toast.error("Could not load team members", "Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function openNew() {
    setEditing(null);
    setDisplayName("");
    setEmail("");
    setPassword("");
    setRole("storekeeper");
    setCanViewCost(ROLE_PRESETS.storekeeper.canViewCost);
    setPermissions({ ...ROLE_PRESETS.storekeeper.permissions });
    setDrawerOpen(true);
  }

  function openEdit(m: TeamMember) {
    setEditing(m);
    setDisplayName(m.display_name);
    setEmail(m.email ?? "");
    setPassword("");
    setRole(m.role);
    setCanViewCost(m.can_view_cost);
    setPermissions({ ...(m.permissions ?? ROLE_PRESETS[m.role].permissions) });
    setDrawerOpen(true);
  }

  function applyRolePreset(nextRole: TeamRole) {
    const preset = ROLE_PRESETS[nextRole];
    setRole(nextRole);
    setCanViewCost(preset.canViewCost);
    setPermissions(
      Object.fromEntries(
        Object.entries(preset.permissions).map(([k, v]) => [k, [...(v ?? [])]]),
      ) as PermissionMatrix,
    );
  }

  function togglePerm(mod: RbacModule, act: RbacAction) {
    setPermissions((prev) => {
      const current = new Set(prev[mod] ?? []);
      if (current.has(act)) current.delete(act);
      else current.add(act);
      return { ...prev, [mod]: Array.from(current) };
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/v1/team", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editing
            ? {
                id: editing.id,
                displayName,
                email,
                role,
                canViewCost,
                permissions,
                ...(password ? { password } : {}),
              }
            : {
                displayName,
                email,
                role,
                canViewCost,
                permissions,
                ...(password ? { password } : {}),
              },
        ),
      });
      const j = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !j.ok) {
        toast.error("Save failed", j.message);
        return;
      }
      toast.success(editing ? "Permissions updated" : "Team member added", displayName);
      setDrawerOpen(false);
      void load();
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(m: TeamMember) {
    const res = await fetch("/api/v1/team", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: m.id, active: !m.active }),
    });
    const j = (await res.json().catch(() => ({}))) as { message?: string };
    if (!res.ok) {
      toast.error("Could not update status", j.message ?? `HTTP ${res.status}`);
      return;
    }
    toast.success(m.active ? `Access revoked for ${m.display_name}` : `Access restored for ${m.display_name}`);
    void load();
  }

  function previewAsRole(r: TeamRole, label: string) {
    setDemoRolePreview(r);
    toast.info(`Previewing as ${label}`, "Sidebar updated to show only permitted modules.");
    window.dispatchEvent(new Event("ms-demo-role-change"));
  }

  const q = search.trim().toLowerCase();
  const visible = members.filter(
    (m) =>
      !q ||
      m.display_name.toLowerCase().includes(q) ||
      (m.email ?? "").toLowerCase().includes(q) ||
      ROLE_PRESETS[m.role]?.label.toLowerCase().includes(q),
  );

  const activeCount = members.filter((m) => m.active).length;
  const costCount = members.filter((m) => m.active && m.can_view_cost).length;

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-[#E2E2DD] rounded-[6px] border border-[#E2E2DD] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-3.5">
          <p className="text-[11px] font-medium text-[#5A5F66]">Total Team</p>
          <p className="mt-1 text-[19px] font-bold text-[#141517] tabular-nums">{members.length}</p>
        </div>
        <div className="p-3.5">
          <p className="text-[11px] font-medium text-[#5A5F66]">Active Access</p>
          <p className="mt-1 text-[19px] font-bold text-[#145A32] tabular-nums">{activeCount}</p>
        </div>
        <div className="p-3.5">
          <p className="text-[11px] font-medium text-[#5A5F66]">Can View Costs</p>
          <p className="mt-1 text-[19px] font-bold text-[#0F4C81] tabular-nums">{costCount}</p>
        </div>
        <div className="p-3.5">
          <p className="text-[11px] font-medium text-[#5A5F66]">Role Presets</p>
          <p className="mt-1 text-[19px] font-bold text-[#141517] tabular-nums">{ROLE_LIST.length}</p>
        </div>
      </div>

      {/* Quick Role Guide Strip */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {ROLE_LIST.map((preset) => (
          <div
            key={preset.role}
            className="flex flex-col justify-between rounded-[6px] border border-[#E2E2DD] bg-white p-3.5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-bold text-[#141517]">{preset.label}</span>
                <span className="text-[10.5px] font-medium text-[#5A5F66]">
                  {preset.canViewCost ? "Costs visible" : "Costs hidden"}
                </span>
              </div>
              <p className="mt-1 text-[11.5px] leading-snug text-[#5A5F66]">{preset.description}</p>
            </div>
            <button
              type="button"
              onClick={() => previewAsRole(preset.role, preset.label)}
              className="mt-2.5 inline-flex h-7 w-fit items-center gap-1 rounded-[4px] border border-[#C5D6E6] bg-[#EEF3F8] px-2.5 text-[11px] font-semibold text-[#0F4C81] hover:bg-[#DCE6F0] cursor-pointer"
            >
              <Eye className="h-3 w-3" />
              Preview as {preset.label}
            </button>
          </div>
        ))}
      </div>

      {/* Team Members Table */}
      <section className="overflow-hidden rounded-[6px] border border-[#E2E2DD] bg-white">
        <ListToolbar
          title="Team Members"
          count={visible.length}
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Search name, email, or role…"
          primaryLabel="Add team member"
          onPrimary={openNew}
        />

        {loading ? (
          <p className="p-8 text-center text-[13px] text-[#5A5F66]">Loading team…</p>
        ) : visible.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-[13.5px] font-semibold text-[#141517]">No team members yet</p>
            <p className="mt-1 text-[12.5px] text-[#5A5F66]">
              Add your staff and pick a role preset to control exactly what they can see and do.
            </p>
            <button
              type="button"
              onClick={openNew}
              className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-[5px] bg-[#0F4C81] px-4 text-[12.5px] font-semibold text-white cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add first member
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5A5F66]">
                <tr>
                  <th className="px-4 py-2.5">Name</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Costs &amp; Margins</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEC]">
                {visible.map((m) => (
                  <tr key={m.id} className="hover:bg-[#FAFAF8]">
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-[#141517]">{m.display_name}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#5A5F66]">
                        <span>{m.email || "No email"}</span>
                        {m.email && (
                          <span
                            className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                              m.has_password
                                ? "bg-[#EDF7F3] text-[#11664D]"
                                : "bg-[#FBF5EB] text-[#9A5B00]"
                            }`}
                          >
                            {m.has_password ? "Login ready" : "No password"}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusPill tone="primary">{ROLE_PRESETS[m.role]?.label ?? m.role}</StatusPill>
                    </td>
                    <td className="px-4 py-2.5 text-[12px]">
                      {m.can_view_cost ? (
                        <span className="inline-flex items-center gap-1 text-[#145A32] font-medium">
                          <Eye className="h-3.5 w-3.5" /> Visible
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#5A5F66]">
                          <EyeOff className="h-3.5 w-3.5" /> Hidden
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusPill tone={m.active ? "success" : "danger"}>
                        {m.active ? "Active" : "Revoked"}
                      </StatusPill>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-[#E2E2DD] bg-white px-2.5 text-[11.5px] font-medium text-[#22252A] hover:bg-[#F6F6F4] cursor-pointer"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Access
                        </button>
                        {m.role !== "owner" && (
                          <button
                            type="button"
                            onClick={() => void toggleActive(m)}
                            title={m.active ? "Revoke access" : "Restore access"}
                            className={`inline-flex h-7 items-center gap-1 rounded-[4px] border px-2 text-[11.5px] font-medium cursor-pointer ${
                              m.active
                                ? "border-[#F0C9C6] bg-[#FDF2F1] text-[#B42318] hover:bg-[#FBE4E2]"
                                : "border-[#C3DECB] bg-[#EEF6F0] text-[#145A32] hover:bg-[#E1F0E5]"
                            }`}
                          >
                            <Power className="h-3 w-3" />
                            {m.active ? "Revoke" : "Restore"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Live Activity Feed */}
      <section className="rounded-[6px] border border-[#E2E2DD] bg-white overflow-hidden">
        <div className="flex items-center gap-2 border-b border-[#EFEFEC] px-4 py-3">
          <Activity className="h-4 w-4 text-[#0F4C81]" />
          <h2 className="text-[14px] font-semibold text-[#141517]">Recent Team Activity</h2>
        </div>
        {activity.length === 0 ? (
          <p className="p-6 text-center text-[12.5px] text-[#5A5F66]">No activity recorded yet.</p>
        ) : (
          <ul className="divide-y divide-[#EFEFEC] text-[12.5px]">
            {activity.slice(0, 12).map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <div>
                  <span className="font-semibold text-[#141517]">{a.actor_name}</span>{" "}
                  <span className="text-[#4B5057]">{formatActionLabel(a.action)}</span>
                  {a.reason && <span className="text-[#5A5F66]"> · {a.reason}</span>}
                </div>
                <span className="text-[11px] text-[#5A5F66] tabular-nums">
                  {new Date(a.at_time).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Slide-over Permission Editor */}
      <FormDrawer
        open={drawerOpen}
        title={editing ? `Edit Access — ${editing.display_name}` : "Add Team Member"}
        subtitle="Pick a role preset to auto-fill permissions, then fine-tune any checkbox below."
        onClose={() => setDrawerOpen(false)}
        width="max-w-3xl"
      >
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-3 rounded-[6px] border border-[#E2E2DD] bg-white p-4 sm:grid-cols-2">
            <FieldBox label="Full name" required>
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Suresh Solanki"
                className="ds-control w-full text-[13px]"
              />
            </FieldBox>
            <FieldBox label="Email (used for sign-in)">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="suresh@company.com"
                className="ds-control w-full text-[13px]"
              />
            </FieldBox>
            <FieldBox
              label={editing ? "Reset login password (optional)" : "Login password (optional)"}
              hint="Min 6 characters. Leave blank to keep current password."
            >
              <input
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={editing ? "Leave blank to keep unchanged" : "Set employee password"}
                className="ds-control w-full text-[13px]"
              />
            </FieldBox>
            <FieldBox label="Role preset">
              <select
                value={role}
                onChange={(e) => applyRolePreset(e.target.value as TeamRole)}
                className="ds-control w-full text-[13px]"
              >
                {ROLE_LIST.map((r) => (
                  <option key={r.role} value={r.role}>
                    {r.label} — {r.demoName}
                  </option>
                ))}
              </select>
            </FieldBox>
            <div className="flex items-end">
              <label className="flex h-10 w-full cursor-pointer items-center justify-between rounded-[5px] border border-[#E2E2DD] bg-[#FAFAF8] px-3 text-[12.5px] font-medium text-[#141517]">
                <span>Can view costs &amp; margins</span>
                <input
                  type="checkbox"
                  checked={canViewCost}
                  onChange={(e) => setCanViewCost(e.target.checked)}
                />
              </label>
            </div>
          </div>

          {/* Module × Action Matrix */}
          <div className="overflow-x-auto rounded-[6px] border border-[#E2E2DD] bg-white">
            <table className="w-full text-left text-[12.5px]">
              <thead className="border-b border-[#E2E2DD] bg-[#FAFAF8] text-[10.5px] font-bold uppercase tracking-[0.04em] text-[#5A5F66]">
                <tr>
                  <th className="px-3.5 py-2.5">Module</th>
                  {RBAC_ACTIONS.map((act) => (
                    <th key={act} className="px-2 py-2.5 text-center">
                      {act}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEC]">
                {RBAC_MODULES.map((mod) => {
                  const activeSet = new Set(permissions[mod.key] ?? []);
                  return (
                    <tr key={mod.key} className="hover:bg-[#FAFAF8]">
                      <td className="px-3.5 py-2 font-medium text-[#141517]">{mod.label}</td>
                      {RBAC_ACTIONS.map((act) => (
                        <td key={act} className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={activeSet.has(act)}
                            onChange={() => togglePerm(mod.key, act)}
                            aria-label={`${mod.label} ${act}`}
                            className="h-4 w-4 cursor-pointer"
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="h-9 rounded-[5px] border border-[#C9C9C2] bg-white px-4 text-[13px] font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-[5px] bg-[#0F4C81] px-5 text-[13px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving…" : editing ? "Save permissions" : "Add member"}
            </button>
          </div>
        </form>
      </FormDrawer>
    </div>
  );
}
