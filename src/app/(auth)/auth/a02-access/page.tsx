"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, KeyRound, Lock, Database, ArrowLeft } from "lucide-react";
import { useToast } from "@/components/toast-provider";

export default function SignInPage() {
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState<"login" | "recover" | "confirm">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/v1/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; redirectTo?: string };
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Sign in failed.");
        return;
      }
      toast.success("Signed in");
      router.push(data.redirectTo ?? "/app/a05-overview");
      router.refresh();
    } catch {
      setError("Network error. Check connectivity and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRecoverRequest(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await fetch("/api/v1/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request", email }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        resetTokenPreview?: string;
      };
      if (!res.ok) {
        setError(data.message ?? "Could not start recovery.");
        return;
      }
      setInfo(data.message ?? "Recovery instructions issued.");
      if (data.resetTokenPreview) {
        setPreviewToken(data.resetTokenPreview);
        setResetToken(data.resetTokenPreview);
      }
      setMode("confirm");
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRecoverConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/v1/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm", token: resetToken, newPassword }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Password reset failed.");
        return;
      }
      toast.success("Password updated", "Sign in with your new password.");
      setPassword("");
      setMode("login");
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F1F5F9] p-4 sm:p-6">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-[var(--shadow-panel)] lg:grid-cols-12">
        {/* Brand Panel */}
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
              Welcome back to your workspace
            </h2>
            <p className="mt-3 text-[15px] font-medium leading-relaxed text-sky-100/90">
              Review confirmed stock balances, post GRNs and dispatches, inspect lot history, and
              reconcile offline sync queues securely.
            </p>
          </div>

          <ul className="space-y-4 text-[14px] font-medium text-sky-100">
            <li className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white/10">
                <Lock className="h-4 w-4 text-sky-200" strokeWidth={1.75} />
              </span>
              <span>HttpOnly secure session cookies with origin protection</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white/10">
                <Database className="h-4 w-4 text-sky-200" strokeWidth={1.75} />
              </span>
              <span>Strict per-company PostgreSQL RLS enforcement</span>
            </li>
          </ul>
        </aside>

        {/* Auth Form Column */}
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
              A02
            </span>
          </div>

          {mode === "login" && (
            <>
              <h1 className="type-page-title">Sign in to your workspace</h1>
              <p className="mt-1.5 text-[15px] font-medium text-[#64748B]">
                Owner access with HttpOnly secure session cookies.
              </p>
              {error && (
                <div
                  role="alert"
                  className="mt-5 rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] font-semibold text-[#B71C1C]"
                >
                  {error}
                </div>
              )}
              <form onSubmit={handleLogin} className="mt-6 space-y-5">
                <div>
                  <label htmlFor="login-email" className="ds-label">
                    Email
                  </label>
                  <input
                    id="login-email"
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
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="login-password" className="ds-label">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setMode("recover");
                      }}
                      className="text-[13px] font-bold text-[#0057A8] hover:text-[#005097] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    className="ds-control mt-1.5 w-full"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex min-h-[46px] w-full items-center justify-center rounded-[12px] bg-[#0057A8] px-5 text-[15px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] disabled:opacity-50 cursor-pointer"
                >
                  {busy ? "Signing in..." : "Sign in"}
                </button>
              </form>
            </>
          )}

          {mode === "recover" && (
            <>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-[14px] border border-[#BFDBFE] bg-[#EFF6FF] text-[#0057A8]">
                  <KeyRound className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <h1 className="type-page-title">Account recovery</h1>
              </div>
              <p className="mt-2 text-[15px] font-medium text-[#64748B]">
                Request a single-use recovery token to reset your password.
              </p>
              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] font-semibold text-[#B71C1C]"
                >
                  {error}
                </div>
              )}
              <form onSubmit={handleRecoverRequest} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="rec-email" className="ds-label">
                    Registered email
                  </label>
                  <input
                    id="rec-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="ds-control mt-1.5 w-full"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[46px] w-full rounded-[12px] bg-[#0057A8] px-5 text-[15px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer"
                >
                  {busy ? "Sending..." : "Request recovery token"}
                </button>
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-[14px] font-semibold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
                  Back to sign in
                </button>
              </form>
            </>
          )}

          {mode === "confirm" && (
            <>
              <h1 className="type-page-title">Set new password</h1>
              {info && (
                <p className="mt-3 rounded-[14px] border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-[13px] font-semibold text-[#11664D]">
                  {info}
                </p>
              )}
              {previewToken && (
                <div className="mt-3 rounded-[14px] border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-[13px] font-semibold text-[#0057A8] break-all">
                  Sandbox recovery token: <strong className="font-mono">{previewToken}</strong>
                </div>
              )}
              {error && (
                <div
                  role="alert"
                  className="mt-3 rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] font-semibold text-[#B71C1C]"
                >
                  {error}
                </div>
              )}
              <form onSubmit={handleRecoverConfirm} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="recovery-token" className="ds-label">
                    Recovery token
                  </label>
                  <input
                    id="recovery-token"
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    className="ds-control mt-1.5 w-full font-mono text-[13px]"
                  />
                </div>
                <div>
                  <label htmlFor="recovery-password" className="ds-label">
                    New password (min 12 chars)
                  </label>
                  <input
                    id="recovery-password"
                    type="password"
                    required
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="ds-control mt-1.5 w-full"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[46px] w-full rounded-[12px] bg-[#0057A8] px-5 text-[15px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097] cursor-pointer"
                >
                  {busy ? "Updating..." : "Update password"}
                </button>
              </form>
            </>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-5 text-[14px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#64748B]">
              <ShieldCheck className="h-4 w-4 text-[#11664D]" strokeWidth={1.75} />
              Encrypted session
            </span>
            <Link
              href="/auth/a01-join"
              className="font-bold text-[#0057A8] hover:text-[#005097] hover:underline"
            >
              Create account
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
