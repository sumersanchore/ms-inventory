"use client";

import React, { useState } from "react";
import { PageHeader } from "@/components/primitives";
import { Catalog } from "@/components/catalog";
import { TeamAccessManager } from "@/components/team/team-access-manager";

export default function PeopleAndTeamPage() {
  const [tab, setTab] = useState<"team" | "employees">("team");

  return (
    <div className="space-y-4">
      <PageHeader
        screenId="M10"
        title="Team & Access"
        subtitle="Manage employee roles, module-by-module permissions, cost visibility, and live activity."
        offlineMode="Online"
      />

      <div className="flex items-center gap-1 border-b border-[#E2E2DD]">
        <button
          type="button"
          onClick={() => setTab("team")}
          className={`relative h-9 px-3 text-[13px] cursor-pointer ${
            tab === "team"
              ? "font-semibold text-[#141517] after:absolute after:inset-x-0 after:-bottom-[1px] after:h-[2px] after:bg-[#0F4C81]"
              : "font-medium text-[#5A5F66] hover:text-[#141517]"
          }`}
        >
          Roles &amp; Permissions
        </button>
        <button
          type="button"
          onClick={() => setTab("employees")}
          className={`relative h-9 px-3 text-[13px] cursor-pointer ${
            tab === "employees"
              ? "font-semibold text-[#141517] after:absolute after:inset-x-0 after:-bottom-[1px] after:h-[2px] after:bg-[#0F4C81]"
              : "font-medium text-[#5A5F66] hover:text-[#141517]"
          }`}
        >
          Employee Records
        </button>
      </div>

      {tab === "team" ? <TeamAccessManager /> : <Catalog screen={10} />}
    </div>
  );
}
