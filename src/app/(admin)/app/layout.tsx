import React from "react";
import { redirect } from "next/navigation";
import { getServerOwnerSession, runInTenantTx } from "@/server/auth";
import { getSharedPool } from "@/server/runtime";
import { AppShell } from "@/components/app-shell";
import type { PermissionMatrix, TeamRole } from "@/lib/domain/rbac";

export const dynamic = "force-dynamic";

export default async function OwnerAppLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerOwnerSession();
  if (!session) {
    redirect("/auth/a02-access");
  }
  if (!session.emailVerified) {
    redirect("/auth/a01-join");
  }

  let warehouses: { id: string; code: string; name: string }[] = [];
  let enabledModules: string[] = ["production", "job_work", "tools"];
  let memberRole: TeamRole = "owner";
  let memberPermissions: PermissionMatrix | undefined;
  let canViewCost = true;

  if (session.companyId) {
    const pool = getSharedPool();
    if (pool) {
      const data = await runInTenantTx(pool, session.companyId, async (client) => {
        const whRes = await client.query<{ id: string; code: string; name: string }>(
          "SELECT id, code, name FROM inv.warehouse WHERE company_id = $1 AND archived_at IS NULL ORDER BY is_default DESC, name ASC",
          [session.companyId],
        );
        const setRes = await client.query<{ enabled_modules: string[] }>(
          "SELECT enabled_modules FROM inv.company_settings WHERE company_id = $1",
          [session.companyId],
        );
        let role: TeamRole = "owner";
        let perms: PermissionMatrix | undefined;
        let viewCost = true;
        if (session.isMember) {
          const mRes = await client.query<{
            role: TeamRole;
            permissions: PermissionMatrix | null;
            can_view_cost: boolean;
          }>(
            "SELECT role, permissions, can_view_cost FROM inv.company_member WHERE company_id = $1 AND id = $2 LIMIT 1",
            [session.companyId, session.memberId ?? session.principalId],
          ).catch(() => ({ rows: [] }));
          const m = mRes.rows[0];
          if (m) {
            role = m.role;
            perms = m.permissions ?? undefined;
            viewCost = m.role === "owner" ? true : m.can_view_cost;
          } else if (session.memberRole) {
            role = session.memberRole as TeamRole;
            viewCost = false;
          }
        }
        return {
          warehouses: whRes.rows,
          enabledModules: Array.isArray(setRes.rows[0]?.enabled_modules)
            ? setRes.rows[0]!.enabled_modules
            : ["production", "job_work", "tools"],
          role,
          perms,
          viewCost,
        };
      }).catch(() => ({
        warehouses: [],
        enabledModules: ["production", "job_work", "tools"],
        role: (session.memberRole as TeamRole) ?? "owner",
        perms: undefined,
        viewCost: !session.isMember,
      }));
      warehouses = data.warehouses;
      enabledModules = data.enabledModules;
      memberRole = data.role;
      memberPermissions = data.perms;
      canViewCost = data.viewCost;
    }
  }

  return (
    <AppShell
      user={{
        displayName: session.displayName,
        email: session.email,
        companyName: session.legalName,
        warehouses,
        enabledModules,
        setupRequired: !session.companyId,
        isMember: Boolean(session.isMember),
        role: memberRole,
        permissions: memberPermissions,
        canViewCost,
      }}
    >
      {children}
    </AppShell>
  );
}
