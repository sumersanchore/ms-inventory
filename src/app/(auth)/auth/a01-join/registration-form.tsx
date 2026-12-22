"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Database, Lock, ShieldCheck, WifiOff } from "lucide-react";
import { useToast } from "@/components/toast-provider";

export default function RegistrationForm() {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleRegister(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!terms) {
      setError("Please accept the Terms and Privacy Notice to continue.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, terms: "accepted" }),
      });
      const data = (await response.json()) as { ok?: boolean; message?: string; emailVerified?: boolean };
      if (!response.ok || !data.ok) {
        setError(data.message ?? "Could not create account.");
        return;
      }
      if (!data.emailVerified) {
        setError("This address already has an account. Sign in to continue.");
        return;
      }
      toast.success("Account created", "Continuing to Business Setup.");
      router.push("/app/a03-setup");
      router.refresh();
    } catch {
      setError("Network error. Please check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F1F5F9] p-4 sm:p-6">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-[#E2E8F0] bg-white shadow-[var(--shadow-panel)] lg:grid-cols-12">
        <aside className="hidden flex-col justify-between bg-[#023969] p-10 text-white lg:col-span-5 lg:flex">
          <div>
            <Link href="/" className="inline-flex items-center gap-3 font-extrabold">MS Inventory</Link>
            <h2 className="mt-10 text-[28px] font-extrabold leading-tight tracking-[-0.04em]">Set up your isolated company ledger</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-sky-100/90">One active owner per company. Stock and financial records are isolated by PostgreSQL Row Level Security.</p>
          </div>
          <ul className="space-y-4 text-[14px] text-sky-100">
            <li className="flex items-center gap-3"><Database className="h-5 w-5" /> Stock ledger with six decimal precision</li>
            <li className="flex items-center gap-3"><Lock className="h-5 w-5" /> Secure session cookies and isolated owner access</li>
            <li className="flex items-center gap-3"><WifiOff className="h-5 w-5" /> Encrypted offline vault on enrolled devices</li>
          </ul>
        </aside>
        <section className="p-6 sm:p-10 lg:col-span-7 lg:p-12">
          <div className="mb-6 flex items-center justify-between">
            <Link href="/" className="font-extrabold text-[#0057A8] lg:hidden">MS Inventory</Link>
            <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#475569]">A01</span>
          </div>
          <h1 className="type-page-title">Create owner account</h1>
          <p className="mt-1.5 text-[15px] text-[#64748B]">Create the owner account for your company.</p>
          {error && <div role="alert" className="mt-5 rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] font-semibold text-[#B71C1C]">{error}</div>}
          <form onSubmit={handleRegister} className="mt-6 space-y-5">
            <div><label htmlFor="reg-name" className="ds-label">Owner full name *</label><input id="reg-name" className="ds-control mt-1.5 w-full" required minLength={2} maxLength={120} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} /></div>
            <div><label htmlFor="reg-email" className="ds-label">Work email *</label><input id="reg-email" className="ds-control mt-1.5 w-full" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></div>
            <div><label htmlFor="reg-password" className="ds-label">Password (min 12 characters) *</label><input id="reg-password" className="ds-control mt-1.5 w-full" type="password" required minLength={12} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></div>
            <label className="flex items-start gap-3 text-[14px]"><input type="checkbox" checked={terms} onChange={(event) => setTerms(event.target.checked)} className="mt-1 h-4 w-4" /><span>I accept the Terms of Service and Privacy Notice for business inventory data.</span></label>
            <button type="submit" disabled={busy} className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#0057A8] px-5 font-semibold text-white disabled:opacity-50">{busy ? "Creating account..." : "Create account"}<ArrowRight className="h-4 w-4" /></button>
          </form>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-5 text-[14px]">
            <span className="inline-flex items-center gap-1.5 text-[#64748B]"><ShieldCheck className="h-4 w-4 text-[#11664D]" /> Online only</span>
            <Link href="/auth/a02-access" className="font-bold text-[#0057A8] hover:underline">Already registered? Sign in</Link>
          </div>
        </section>
      </div>
    </main>
  );
}
