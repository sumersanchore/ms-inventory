import Link from "next/link";
import { ArrowRight, ShieldCheck, WifiOff, Layers, Database } from "lucide-react";

export default function PublicLandingPage() {
  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#172B40]">
      <header className="border-b border-[#E1E7EF] bg-white">
        <div className="mx-auto flex h-[60px] max-w-6xl items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-[#0859B6] text-[13px] font-bold text-white">
              MS
            </div>
            <span className="text-[16px] font-semibold tracking-tight">MS Inventory</span>
          </div>
          <nav className="flex items-center gap-3 text-[13px]">
            <Link href="/auth/a02-access" className="font-medium text-[#172B40] hover:text-[#0859B6]">
              Sign in
            </Link>
            <Link
              href="/auth/a01-join"
              className="inline-flex h-9 items-center rounded-[6px] bg-[#0859B6] px-4 font-medium text-white hover:bg-[#064B9A]"
            >
              Create account
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 md:px-6 md:py-16">
        <div className="max-w-2xl">
          <h1 className="text-[32px] font-semibold tracking-tight leading-tight text-[#172B40] md:text-[38px]">
            Industrial inventory management with an audit-ready stock ledger
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-[#526579]">
            Built for Indian manufacturers, workshops, fabricators, and hardware distributors.
            Track warehouses, purchases, sales, production BOMs, job work, serialized tools, and
            payments with PostgreSQL Row Level Security and offline-first data entry.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/auth/a01-join"
              className="inline-flex h-11 items-center gap-2 rounded-[6px] bg-[#0859B6] px-5 text-[14px] font-medium text-white hover:bg-[#064B9A]"
            >
              Start free setup
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/auth/a02-access"
              className="inline-flex h-11 items-center rounded-[6px] border border-[#E1E7EF] bg-white px-5 text-[14px] font-medium text-[#172B40] hover:bg-slate-50"
            >
              Returning owner sign in
            </Link>
          </div>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Database,
              title: "PostgreSQL RLS Ledger",
              desc: "Immutable double-checked stock legs, moving weighted-average costing, and zero negative stock.",
            },
            {
              icon: WifiOff,
              title: "Offline-First Sync",
              desc: "Queue receipts, issues, counts, and dispatches locally and reconcile safely on reconnect.",
            },
            {
              icon: Layers,
              title: "Complete Operations",
              desc: "Items, GRN inspection, sales dispatch, BOM production, job work, tools, and party statements.",
            },
            {
              icon: ShieldCheck,
              title: "Strict Tenant Isolation",
              desc: "One active owner per company, enrolled devices, isolated staff MFA console, and full audit history.",
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="rounded-[6px] border border-[#E1E7EF] bg-white p-5">
                <Icon className="h-5 w-5 text-[#0859B6]" />
                <h2 className="mt-3 text-[15px] font-medium text-[#172B40]">{f.title}</h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#526579]">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
