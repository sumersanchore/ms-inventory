"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, ArrowRight, CheckCircle2, Lock, Database, WifiOff } from "lucide-react";
import { useToast } from "@/components/toast-provider";

export default function RegistrationForm({ pendingEmail }: { pendingEmail?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState<"register" | "verify" | "sign-in">(pendingEmail ? "verify" : "register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(pendingEmail ?? "");
  const [password, setPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [code, setCode] = useState("");
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!resendAt) return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [resendAt]);

  function startResendTimer(delay: number) {
    setSeconds(delay);
    setResendAt(Date.now() + delay * 1000);
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!terms) {
      setError("Please accept the Terms and Privacy Notice to continue.");
      return;
    }
    if (password.length < 12) {
      setError("Password must be at least 12 characters.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, terms: "accepted" }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        email?: string;
        emailVerified?: boolean;
        deliveryMode?: "email" | "sandbox_preview" | "local_direct";
        verificationCodePreview?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Could not create account.");
        return;
      }
      if (data.deliveryMode === "local_direct") {
        if (!data.emailVerified) {
          setStep("sign-in");
          return;
        }
        toast.success("Account created", "Continuing to Business Setup.");
        router.push("/app/a03-setup");
        router.refresh();
        return;
      }
      setEmail(data.email ?? email.trim().toLowerCase());
      setPreviewCode(data.verificationCodePreview ?? null);
      setCode("");
      setPassword("");
      startResendTimer(60);
      if (data.deliveryMode === "email") {
        // Use the submitted credentials so signing up never grants an existing account's session.
        setStep("sign-in");
        const session = await fetch("/api/v1/auth/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        if (!session.ok) return;
        const { redirectTo } = (await session.json()) as { redirectTo?: string };
        if (redirectTo !== "/auth/a01-join") return;
      }
      setStep("verify");
    } catch {
      setError("Network error. Please check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/v1/auth/verify/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { message?: string; verificationCodePreview?: string };
      if (!res.ok) {
        if (res.status === 429) startResendTimer(Number(res.headers.get("Retry-After")) || 60);
        setError(data.message ?? "Could not request another code.");
        return;
      }
      setPreviewCode(data.verificationCodePreview ?? null);
      setCode("");
      startResendTimer(60);
      toast.success("New verification code issued");
    } catch {
      setError("Network error. Please check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/v1/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Verification failed.");
        return;
      }
      toast.success("Email verified", "Continuing to Business Setup.");
      router.push("/app/a03-setup");
      router.refresh();
    } catch {
      setError("Network error during verification.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F1F5F9] p-4 sm:p-6">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-[var(--shadow-panel)] lg:grid-cols-12">
        {/* Brand Context Panel */}
        <aside className="hidden flex-col justify-between bg-[#023969] p-10 text-white lg:col-span-5 lg:flex">
          <div>
            <Link href="/" className="inline-flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#0057A8] text-[14px] font-extrabold tracking-[-0.04em] text-white">
                MS
              </span>
              <span className="text-[18px] font-extrabold tracking-[-0.04em] text-white">
                MS Inventory
              </span>
            </Link>
            <h2 className="mt-10 text-[28px] font-extrabold leading-tight tracking-[-0.04em] text-white">
              Set up your isolated company ledger
            </h2>
            <p className="mt-3 text-[15px] font-medium leading-relaxed text-sky-100/90">
              One active owner per company. Every stock leg, cost rate, and financial allocation is
              protected inside PostgreSQL Row-Level Security.
            </p>
          </div>

          <ul className="space-y-4 text-[14px] font-medium text-sky-100">
            <li className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white/10">
                <Database className="h-4 w-4 text-sky-200" strokeWidth={1.75} />
              </span>
              <span>Double-checked stock ledger with six-decimal precision</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white/10">
                <Lock className="h-4 w-4 text-sky-200" strokeWidth={1.75} />
              </span>
              <span>Secure HttpOnly session cookies & isolated owner access</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white/10">
                <WifiOff className="h-4 w-4 text-sky-200" strokeWidth={1.75} />
              </span>
              <span>Optional encrypted IndexedDB vault for enrolled devices</span>
            </li>
          </ul>
        </aside>

        {/* Form Column */}
        <section className="p-6 sm:p-10 lg:col-span-7 lg:p-12">
          <div className="mb-6 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5 lg:invisible lg:h-0 lg:overflow-hidden">
              <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-[#0057A8] text-[13px] font-extrabold text-white">
                MS
              </span>
              <span className="text-[16px] font-extrabold tracking-[-0.04em] text-[#0F172A]">
                MS Inventory
              </span>
            </Link>
            <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#475569]">
              A01
            </span>
          </div>

          {step === "register" ? (
            <>
              <h1 className="type-page-title">Create owner account</h1>
              <p className="mt-1.5 text-[15px] font-medium text-[#64748B]">
                Create the owner account for your company.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mt-5 rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] font-semibold text-[#B71C1C]"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleRegister} className="mt-6 space-y-5">
                <div>
                  <label htmlFor="reg-name" className="ds-label">
                    Owner full name *
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    placeholder="Rajesh Kulkarni"
                    className="ds-control mt-1.5 w-full"
                  />
                </div>
                <div>
                  <label htmlFor="reg-email" className="ds-label">
                    Work email *
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="owner@company.in"
                    className="ds-control mt-1.5 w-full"
                  />
                </div>
                <div>
                  <label htmlFor="reg-password" className="ds-label">
                    Password (min 12 characters) *
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={12}
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    className="ds-control mt-1.5 w-full"
                  />
                </div>
                <label className="flex items-start gap-3 rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-[14px] font-medium text-[#475569] cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={terms}
                    onChange={(e) => setTerms(e.target.checked)}
                    className="mt-1 h-4 w-4 shrink-0 rounded"
                  />
                  <span>
                    I accept the Terms of Service and Privacy Notice for business inventory data.
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#0057A8] px-5 text-[15px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] disabled:opacity-50 cursor-pointer"
                >
                  {busy ? "Creating account..." : "Create account"}
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </button>
              </form>
            </>
          ) : step === "sign-in" ? (
            <div>
              <h1 className="type-page-title">Continue to sign in</h1>
              <p className="mt-2 text-[15px] text-[#64748B]">
                If you requested a new account, check your email for a verification code. Sign in to enter the code or request another one.
              </p>
              <Link href="/auth/a02-access" className="mt-6 inline-flex min-h-[44px] items-center font-semibold text-[#0057A8]">
                Sign in
              </Link>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-[14px] border border-[#A7F3D0] bg-[#ECFDF5] text-[#11664D]">
                  <CheckCircle2 className="h-6 w-6" strokeWidth={1.75} />
                </div>
                <div>
                  <h1 className="type-page-title">Verify your email</h1>
                </div>
              </div>
              <p className="mt-2 text-[15px] font-medium text-[#64748B]">
                Enter the 6-digit verification code for <strong className="text-[#0F172A]">{email}</strong>.
              </p>
              {previewCode && (
                <div className="mt-4 rounded-[14px] border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-[13px] font-semibold text-[#0057A8]">
                  Local preview code <strong className="font-mono text-[15px]">{previewCode}</strong>.
                </div>
              )}
              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] font-semibold text-[#B71C1C]"
                >
                  {error}
                </div>
              )}
              <form onSubmit={handleVerify} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="verify-code" className="ds-label">
                    6-digit code
                  </label>
                  <input
                    id="verify-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="ds-control mt-1.5 h-12 w-full text-center font-mono text-[20px] font-bold tracking-[0.35em]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex min-h-[46px] w-full items-center justify-center rounded-[12px] bg-[#0057A8] px-5 text-[15px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] disabled:opacity-50 cursor-pointer"
                >
                  {busy ? "Verifying..." : "Verify & continue to Business Setup"}
                </button>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={busy || seconds > 0}
                    className="min-h-[44px] rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#0057A8] hover:bg-[#EFF6FF] disabled:text-[#64748B] cursor-pointer"
                  >
                    {seconds > 0 ? `Resend code in ${seconds}s` : "Resend code"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setCode("");
                      setPreviewCode(null);
                      setError(null);
                      setStep("register");
                    }}
                    className="min-h-[44px] rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-[14px] font-semibold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  >
                    Change email
                  </button>
                </div>
              </form>
            </>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-5 text-[14px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#64748B]">
              <ShieldCheck className="h-4 w-4 text-[#11664D]" strokeWidth={1.75} />
              Online only
            </span>
            <Link
              href="/auth/a02-access"
              className="font-bold text-[#0057A8] hover:text-[#005097] hover:underline"
            >
              Already registered? Sign in
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
