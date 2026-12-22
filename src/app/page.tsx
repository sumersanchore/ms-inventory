import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  WifiOff,
  Layers,
  Database,
  Package,
  ShoppingCart,
  ReceiptText,
  Factory,
  Handshake,
  Wrench,
  Wallet,
  BarChart3,
  CheckCircle2,
  Lock,
} from "lucide-react";

const FEATURES = [
  {
    icon: Database,
    tone: "bg-[#EFF6FF] text-[#0057A8] border-[#BFDBFE]/60",
    title: "PostgreSQL RLS Ledger",
    desc: "Immutable double-checked stock legs, server-ordered moving weighted-average costing, and strict zero-negative stock enforcement.",
  },
  {
    icon: WifiOff,
    tone: "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]/70",
    title: "Offline-First Sync",
    desc: "Capture receipts, issues, counts, and drafts in an encrypted IndexedDB vault and reconcile safely when connectivity returns.",
  },
  {
    icon: Layers,
    tone: "bg-[#ECFDF5] text-[#11664D] border-[#A7F3D0]/60",
    title: "Complete Operations",
    desc: "Items, GRN inspection hold, sales dispatch, BOM production, job-work challans, serialized tools, and party statements.",
  },
  {
    icon: ShieldCheck,
    tone: "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]/60",
    title: "Strict Tenant Isolation",
    desc: "One active business admin per company, enrolled devices, isolated Super Admin MFA console, and immutable audit history on every write.",
  },
];

const WORKFLOWS = [
  {
    icon: Package,
    tone: "bg-[#EFF6FF] text-[#0057A8]",
    title: "Item Masters & Units",
    desc: "SKUs, variants, categories, barcodes, unit conversions, price lists, and spreadsheet opening balances.",
  },
  {
    icon: ShoppingCart,
    tone: "bg-[#ECFDF5] text-[#11664D]",
    title: "Purchases & Inspection",
    desc: "Purchase orders, GRN into sellable or inspection hold, pass/reject splits, bills, and vendor credits.",
  },
  {
    icon: ReceiptText,
    tone: "bg-[#EEF2FF] text-[#3730A3]",
    title: "Sales & Fulfillment",
    desc: "Quotations, stock reservations, pick & pack, dispatch challans, atomic Sell Now invoices, and returns.",
  },
  {
    icon: Factory,
    tone: "bg-[#FFFBEB] text-[#92400E]",
    title: "Production & Costing",
    desc: "Multi-level BOMs with cycle checks, work orders, material issue, consumption, output costing, and scrap.",
  },
  {
    icon: Handshake,
    tone: "bg-[#F1F5F9] text-[#334155]",
    title: "Job Work Custody",
    desc: "Track outward processing challans, vendor-held material, inward reconciliation, and service settlements.",
  },
  {
    icon: Wrench,
    tone: "bg-[#FEF2F2] text-[#D32F2F]",
    title: "Tools & Maintenance",
    desc: "Serialized asset register, employee checkout, overdue tracking, damage blocks, and calibration logs.",
  },
  {
    icon: Wallet,
    tone: "bg-[#ECFDF5] text-[#11664D]",
    title: "AR/AP & Expenses",
    desc: "Partial payments, advances, refunds, compensating reversals, expenses, and party statements.",
  },
  {
    icon: BarChart3,
    tone: "bg-[#EFF6FF] text-[#0057A8]",
    title: "Reconciled Reports",
    desc: "Stock valuation, ageing, trade margin, factory WIP, lot recall trace, exceptions, and CSV exports.",
  },
];

export default function PublicLandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F1F5F9] text-[#1E293B]">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-5 md:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#0057A8] text-[13px] font-extrabold tracking-[-0.04em] text-white shadow-[0_4px_12px_-4px_rgba(0,87,168,0.4)] sm:h-10 sm:w-10 sm:text-[14px]">
              MS
            </div>
            <span className="whitespace-nowrap text-[15px] font-extrabold tracking-[-0.04em] text-[#0F172A] sm:text-[18px]">
              MS Inventory
            </span>
          </Link>

          <nav aria-label="Public navigation" className="hidden items-center gap-7 text-[14px] font-semibold text-[#64748B] md:flex">
            <a href="#features" className="hover:text-[#0057A8]">
              Platform
            </a>
            <a href="#workflows" className="hover:text-[#0057A8]">
              Workflows
            </a>
            <a href="#security" className="hover:text-[#0057A8]">
              Security
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <Link
              href="/auth/a02-access"
              className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-[12px] px-2.5 text-[13px] font-semibold text-[#1E293B] hover:bg-[#F1F5F9] hover:text-[#0057A8] sm:px-3.5 sm:text-[14px]"
            >
              Sign in
            </Link>
            <Link
              href="/auth/a01-join"
              className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-[12px] bg-[#D32F2F] px-3 text-[13px] font-semibold text-white shadow-[var(--shadow-btn-red)] hover:bg-[#B71C1C] sm:px-5 sm:text-[14px]"
            >
              Create account
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="mx-auto max-w-7xl px-5 pt-10 pb-12 md:px-8 md:pt-14 md:pb-16">
          <div className="rounded-[28px] border border-[#E2E8F0] bg-[#FFFFFF] p-7 shadow-[var(--shadow-panel)] sm:p-10 lg:p-14">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-7">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-1 text-[12px] font-bold text-[#0057A8]">
                  <Lock className="h-3.5 w-3.5" strokeWidth={2} />
                  PostgreSQL 17 · Row-Level Security · Offline-First
                </span>
                <h1 className="type-hero mt-5">
                  Industrial inventory management with an audit-ready stock ledger
                </h1>
                <p className="type-body mt-5 max-w-2xl text-[#64748B]">
                  Built for Indian manufacturers, workshops, fabricators, and hardware distributors.
                  Track warehouses, purchases, sales, production BOMs, job work, serialized tools,
                  and payments with strict tenant isolation and encrypted offline data capture.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <Link
                    href="/auth/a01-join"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-[12px] bg-[#D32F2F] px-6 text-[15px] font-semibold text-white shadow-[var(--shadow-btn-red)] hover:bg-[#B71C1C]"
                  >
                    Start free setup
                    <ArrowRight className="h-4 w-4" strokeWidth={2} />
                  </Link>
                  <Link
                    href="/auth/a02-access"
                    className="inline-flex min-h-[46px] items-center rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-6 text-[15px] font-semibold text-[#1E293B] shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
                  >
                    Returning owner sign in
                  </Link>
                </div>
              </div>

              {/* Architectural Summary Card (No mock metrics) */}
              <div className="lg:col-span-5">
                <div className="rounded-[22px] border border-[#E2E8F0] bg-[#F8FAFC] p-5 sm:p-6">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
                    <div>
                      <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#64748B]">
                        Control Guarantees
                      </p>
                      <p className="mt-0.5 text-[18px] font-bold tracking-[-0.03em] text-[#0F172A]">
                        Ledger Architecture
                      </p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-[11px] font-bold text-[#11664D]">
                      Verified Model
                    </span>
                  </div>

                  <ul className="mt-4 space-y-3">
                    {[
                      {
                        label: "Bucket-separated quantities",
                        detail: "Sellable, reserved, hold, transit, WIP, and vendor custody stay distinct.",
                      },
                      {
                        label: "Six-decimal precision",
                        detail: "Quantities and costs use NUMERIC and decimal.js; money rounds to paise.",
                      },
                      {
                        label: "Compensating reversals",
                        detail: "Posted facts are immutable; corrections link reversal entries explicitly.",
                      },
                      {
                        label: "Device-bound offline vault",
                        detail: "Encrypted IndexedDB queue replays idempotent commands on reconnect.",
                      },
                    ].map((row) => (
                      <li
                        key={row.label}
                        className="flex items-start gap-3 rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-3.5"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-5 w-5 shrink-0 text-[#11664D]"
                          strokeWidth={1.75}
                        />
                        <div className="min-w-0">
                          <p className="text-[14px] font-bold text-[#0F172A]">{row.label}</p>
                          <p className="mt-0.5 text-[13px] font-medium leading-snug text-[#64748B]">
                            {row.detail}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Pillars */}
        <section id="features" className="mx-auto max-w-7xl px-5 py-10 md:px-8 md:py-14">
          <div className="max-w-2xl">
            <p className="text-[13px] font-bold uppercase tracking-[0.06em] text-[#0057A8]">
              Core Platform
            </p>
            <h2 className="type-section mt-2">
              Engineered for accuracy from shop floor to balance sheet
            </h2>
            <p className="type-body mt-4 text-[#64748B]">
              One cohesive application serving public onboarding, business admin operations, isolated Super Admin
              support, REST APIs, and offline capture without fragmented tools.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <article
                  key={f.title}
                  className="ds-card-interactive rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-[var(--shadow-card)]"
                >
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-[14px] border ${f.tone}`}
                  >
                    <Icon className="h-6 w-6" strokeWidth={1.75} />
                  </div>
                  <h3 className="mt-5 text-[18px] font-bold tracking-[-0.03em] text-[#0F172A]">
                    {f.title}
                  </h3>
                  <p className="mt-2 text-[14px] font-medium leading-relaxed text-[#64748B]">
                    {f.desc}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Workflows Grid */}
        <section id="workflows" className="mx-auto max-w-7xl px-5 py-10 md:px-8 md:py-14">
          <div className="rounded-[28px] border border-[#E2E8F0] bg-[#FFFFFF] p-7 shadow-[var(--shadow-panel)] sm:p-10 lg:p-12">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl">
                <p className="text-[13px] font-bold uppercase tracking-[0.06em] text-[#0057A8]">
                  Operational Modules
                </p>
                <h2 className="type-section mt-2">Every workflow, connected</h2>
              </div>
              <Link
                href="/auth/a01-join"
                className="inline-flex min-h-[44px] w-fit items-center gap-2 rounded-[12px] bg-[#0057A8] px-5 text-[14px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097]"
              >
                Explore workspace
                <ArrowRight className="h-4 w-4" strokeWidth={2} />
              </Link>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOWS.map((w) => {
                const Icon = w.icon;
                return (
                  <div
                    key={w.title}
                    className="ds-card-interactive rounded-[16px] border border-[#E2E8F0] bg-[#F8FAFC] p-5 hover:bg-[#FFFFFF]"
                  >
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-[12px] ${w.tone}`}
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.75} />
                    </div>
                    <h3 className="mt-4 text-[16px] font-bold tracking-[-0.02em] text-[#0F172A]">
                      {w.title}
                    </h3>
                    <p className="mt-1.5 text-[14px] font-medium leading-relaxed text-[#64748B]">
                      {w.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Security Banner */}
        <section id="security" className="mx-auto max-w-7xl px-5 pt-4 pb-16 md:px-8 md:pb-20">
          <div className="flex flex-col items-start justify-between gap-6 rounded-[24px] border border-[#E2E8F0] bg-[#FFFFFF] p-7 shadow-[var(--shadow-card)] md:flex-row md:items-center md:p-10">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-[12px] font-bold text-[#11664D]">
                <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                Single-owner security boundary
              </div>
              <h2 className="type-card-heading mt-3">
                Ready to bring disciplined stock control to your workshop?
              </h2>
              <p className="mt-2 text-[15px] font-medium text-[#64748B]">
                Verify your owner email, configure your primary warehouse, and start tracking
                confirmed inventory in minutes.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                href="/auth/a01-join"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-[12px] bg-[#D32F2F] px-6 text-[15px] font-semibold text-white shadow-[var(--shadow-btn-red)] hover:bg-[#B71C1C]"
              >
                Create owner account
                <ArrowRight className="h-4 w-4" strokeWidth={2} />
              </Link>
              <Link
                href="/auth/a02-access"
                className="inline-flex min-h-[46px] items-center rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-5 text-[15px] font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
              >
                Sign in
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Dark Blue Footer (#023969) */}
      <footer className="bg-[#023969] text-white">
        <div className="mx-auto max-w-7xl px-5 py-12 md:px-8 md:py-14">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#0057A8] text-[14px] font-extrabold tracking-[-0.04em] text-white">
                  MS
                </div>
                <span className="text-[18px] font-extrabold tracking-[-0.04em] text-white">
                  MS Inventory
                </span>
              </div>
              <p className="mt-4 max-w-sm text-[14px] font-medium leading-relaxed text-slate-200">
                Audit-ready industrial inventory management with PostgreSQL Row-Level Security,
                weighted-average costing, and offline-first sync.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
              <div>
                <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-sky-200">
                  Product
                </p>
                <ul className="mt-3 space-y-2.5 text-[14px] font-medium text-slate-100">
                  <li>
                    <a href="#features" className="hover:text-white hover:underline">
                      Platform
                    </a>
                  </li>
                  <li>
                    <a href="#workflows" className="hover:text-white hover:underline">
                      Workflows
                    </a>
                  </li>
                  <li>
                    <a href="#security" className="hover:text-white hover:underline">
                      Security
                    </a>
                  </li>
                </ul>
              </div>
              <div>
                <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-sky-200">
                  Access
                </p>
                <ul className="mt-3 space-y-2.5 text-[14px] font-medium text-slate-100">
                  <li>
                    <Link href="/auth/a01-join" className="hover:text-white hover:underline">
                      Create account
                    </Link>
                  </li>
                  <li>
                    <Link href="/auth/a02-access" className="hover:text-white hover:underline">
                      Owner sign in
                    </Link>
                  </li>
                  <li>
                    <Link href="/offline" className="hover:text-white hover:underline">
                      Offline fallback
                    </Link>
                  </li>
                </ul>
              </div>
              <div>
                <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-sky-200">
                  Operations
                </p>
                <ul className="mt-3 space-y-2.5 text-[14px] font-medium text-slate-100">
                  <li>
                    <Link href="/staff" className="hover:text-white hover:underline">
                      Super Admin console
                    </Link>
                  </li>
                  <li>
                    <span className="text-slate-300">Single-owner tenants</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/15 pt-6 text-[13px] font-medium text-sky-100/80 sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} MS Inventory. Built for reliable industrial stock control.</p>
            <p>All postings confirmed exclusively by PostgreSQL.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
