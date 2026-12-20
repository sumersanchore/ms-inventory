import React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export const dynamic = "force-dynamic";

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#172B40]">
      <header className="border-b border-[#14263D] bg-[#14263D] text-white">
        <div className="mx-auto flex h-[60px] max-w-7xl items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-5 w-5 text-amber-300" />
            <span className="text-[15px] font-semibold">MS Inventory · Staff Console</span>
            <span className="rounded bg-white/10 px-2 py-0.5 text-[11px]">Online Only · MFA Isolated</span>
          </div>
          <nav className="hidden sm:flex items-center gap-4 text-[13px] text-slate-200">
            <Link href="/staff/o01-companies" className="hover:text-white">Companies</Link>
            <Link href="/staff/o02-billing" className="hover:text-white">Billing Ops</Link>
            <Link href="/staff/o03-coupons" className="hover:text-white">Offers</Link>
            <Link href="/staff/o04-support" className="hover:text-white">Support</Link>
            <Link href="/staff/o05-operations" className="hover:text-white">Health</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 md:px-6">{children}</main>
    </div>
  );
}
