"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, KeyRound } from "lucide-react";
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
      const data = (await res.json()) as { ok?: boolean; message?: string; resetTokenPreview?: string };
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
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F5F7FA] px-4 py-10">
      <div className="w-full max-w-md rounded-[6px] border border-[#E1E7EF] bg-white p-6 sm:p-7">
        <div className="mb-5 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-[#0859B6] text-[13px] font-bold text-white">
              MS
            </span>
            <span className="text-[15px] font-semibold text-[#172B40]">MS Inventory</span>
          </Link>
          <span className="rounded-[4px] bg-[#E1E7EF] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#172B40]">
            A02
          </span>
        </div>

        {mode === "login" && (
          <>
            <h1 className="text-[20px] font-semibold text-[#172B40]">Sign in to your workspace</h1>
            <p className="mt-1 text-[13px] text-[#526579]">
              Owner access with HttpOnly secure session cookies.
            </p>
            {error && (
              <div role="alert" className="mt-4 rounded-[6px] border border-[#A12222]/25 bg-[#FDECEC] px-3 py-2.5 text-[13px] text-[#A12222]">
                {error}
              </div>
            )}
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-[13px] font-medium text-[#172B40]">
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-[13px] font-medium text-[#172B40]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode("recover");
                    }}
                    className="text-[12px] font-medium text-[#0859B6] hover:underline"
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
                  className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="flex h-11 w-full items-center justify-center rounded-[6px] bg-[#0859B6] px-4 text-[14px] font-medium text-white hover:bg-[#064B9A] disabled:opacity-50"
              >
                {busy ? "Signing in..." : "Sign in"}
              </button>
            </form>
          </>
        )}

        {mode === "recover" && (
          <>
            <h1 className="flex items-center gap-2 text-[20px] font-semibold text-[#172B40]">
              <KeyRound className="h-5 w-5 text-[#0859B6]" />
              Account recovery
            </h1>
            <p className="mt-1 text-[13px] text-[#526579]">
              Request a single-use recovery token to reset your password.
            </p>
            {error && (
              <div role="alert" className="mt-4 rounded-[6px] border border-[#A12222]/25 bg-[#FDECEC] px-3 py-2.5 text-[13px] text-[#A12222]">
                {error}
              </div>
            )}
            <form onSubmit={handleRecoverRequest} className="mt-5 space-y-4">
              <div>
                <label htmlFor="rec-email" className="block text-[13px] font-medium text-[#172B40]">
                  Registered email
                </label>
                <input
                  id="rec-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-11 w-full rounded-[6px] bg-[#0859B6] px-4 text-[14px] font-medium text-white hover:bg-[#064B9A]"
              >
                {busy ? "Sending..." : "Request recovery token"}
              </button>
              <button
                type="button"
                onClick={() => setMode("login")}
                className="w-full text-[13px] font-medium text-[#526579] hover:text-[#172B40]"
              >
                Back to sign in
              </button>
            </form>
          </>
        )}

        {mode === "confirm" && (
          <>
            <h1 className="text-[20px] font-semibold text-[#172B40]">Set new password</h1>
            {info && (
              <p className="mt-2 rounded-[6px] bg-[#E8F5F0] px-3 py-2 text-[12px] text-[#11664D]">{info}</p>
            )}
            {previewToken && (
              <div className="mt-2 rounded-[6px] border border-[#0859B6]/25 bg-[#EBF3FC] px-3 py-2 text-[12px] text-[#0859B6] break-all">
                Sandbox recovery token: <strong className="font-mono">{previewToken}</strong>
              </div>
            )}
            {error && (
              <div role="alert" className="mt-3 rounded-[6px] border border-[#A12222]/25 bg-[#FDECEC] px-3 py-2.5 text-[13px] text-[#A12222]">
                {error}
              </div>
            )}
            <form onSubmit={handleRecoverConfirm} className="mt-4 space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-[#172B40]">Recovery token</label>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#172B40]">New password (min 12 chars)</label>
                <input
                  type="password"
                  required
                  minLength={12}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-11 w-full rounded-[6px] bg-[#0859B6] px-4 text-[14px] font-medium text-white hover:bg-[#064B9A]"
              >
                {busy ? "Updating..." : "Update password"}
              </button>
            </form>
          </>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-[#E1E7EF] pt-4 text-[13px]">
          <span className="flex items-center gap-1 text-[#526579]">
            <ShieldCheck className="h-4 w-4 text-[#11664D]" />
            Encrypted session
          </span>
          <Link href="/auth/a01-join" className="font-medium text-[#0859B6] hover:underline">
            Create account
          </Link>
        </div>
      </div>
    </main>
  );
}
