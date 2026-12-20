import React from "react";
import { redirect } from "next/navigation";
import { getServerOwnerSession, runInTenantTx } from "@/server/auth";
import { getSharedPool } from "@/server/runtime";
import { AppShell } from "@/components/app-shell";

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
        return {
          warehouses: whRes.rows,
          enabledModules: Array.isArray(setRes.rows[0]?.enabled_modules)
            ? setRes.rows[0]!.enabled_modules
            : ["production", "job_work", "tools"],
        };
      }).catch(() => ({
        warehouses: [],
        enabledModules: ["production", "job_work", "tools"],
      }));
      warehouses = data.warehouses;
      enabledModules = data.enabledModules;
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
      }}
    >
      {children}
    </AppShell>
  );
}
