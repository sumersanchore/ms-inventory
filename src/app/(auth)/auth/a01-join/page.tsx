"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, ArrowRight, CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/toast-provider";

export default function RegisterPage() {
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState<"register" | "verify">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [code, setCode] = useState("");
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
        verificationCodePreview?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Could not create account.");
        return;
      }
      if (data.verificationCodePreview) {
        setPreviewCode(data.verificationCodePreview);
        setCode(data.verificationCodePreview);
      }
      toast.success("Account created", "Verify your email to begin company setup.");
      setStep("verify");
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
            A01
          </span>
        </div>

        {step === "register" ? (
          <>
            <h1 className="text-[20px] font-semibold text-[#172B40]">Create owner account</h1>
            <p className="mt-1 text-[13px] text-[#526579]">
              One active owner manages one company subscription across unlimited devices.
            </p>

            {error && (
              <div role="alert" className="mt-4 rounded-[6px] border border-[#A12222]/25 bg-[#FDECEC] px-3 py-2.5 text-[13px] text-[#A12222]">
                {error}
              </div>
            )}

            <form onSubmit={handleRegister} className="mt-5 space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-[13px] font-medium text-[#172B40]">
                  Owner full name *
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  placeholder="Rajesh Kulkarni"
                  className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px]"
                />
              </div>
              <div>
                <label htmlFor="reg-email" className="block text-[13px] font-medium text-[#172B40]">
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
                  className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px]"
                />
              </div>
              <div>
                <label htmlFor="reg-password" className="block text-[13px] font-medium text-[#172B40]">
                  Password (min 12 characters) *
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={12}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-[14px]"
                />
              </div>
              <label className="flex items-start gap-2.5 text-[13px] text-[#526579]">
                <input
                  type="checkbox"
                  checked={terms}
                  onChange={(e) => setTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#E1E7EF]"
                />
                <span>I accept the Terms of Service and Privacy Notice for business inventory data.</span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-[6px] bg-[#0859B6] px-4 text-[14px] font-medium text-white hover:bg-[#064B9A] disabled:opacity-50"
              >
                {busy ? "Creating account..." : "Create account"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 text-[#11664D]">
              <CheckCircle2 className="h-5 w-5" />
              <h1 className="text-[20px] font-semibold text-[#172B40]">Verify your email</h1>
            </div>
            <p className="mt-1 text-[13px] text-[#526579]">
              Enter the 6-digit verification code for <strong>{email}</strong>.
            </p>
            {previewCode && (
              <div className="mt-3 rounded-[6px] border border-[#0859B6]/25 bg-[#EBF3FC] px-3 py-2 text-[12px] text-[#0859B6]">
                Sandbox mode (no SMTP server configured): your verification code is{" "}
                <strong className="font-mono">{previewCode}</strong>.
              </div>
            )}
            {error && (
              <div role="alert" className="mt-4 rounded-[6px] border border-[#A12222]/25 bg-[#FDECEC] px-3 py-2.5 text-[13px] text-[#A12222]">
                {error}
              </div>
            )}
            <form onSubmit={handleVerify} className="mt-4 space-y-4">
              <div>
                <label htmlFor="verify-code" className="block text-[13px] font-medium text-[#172B40]">
                  6-digit code
                </label>
                <input
                  id="verify-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="mt-1 h-11 w-full rounded-[6px] border border-[#E1E7EF] px-3 font-mono text-[18px] tracking-widest text-center"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="flex h-11 w-full items-center justify-center rounded-[6px] bg-[#0859B6] px-4 text-[14px] font-medium text-white hover:bg-[#064B9A] disabled:opacity-50"
              >
                {busy ? "Verifying..." : "Verify & continue to Business Setup"}
              </button>
              <button
                type="button"
                onClick={() => router.push("/app/a03-setup")}
                className="w-full text-center text-[13px] font-medium text-[#526579] hover:text-[#172B40]"
              >
                Skip for now and open setup
              </button>
            </form>
          </>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-[#E1E7EF] pt-4 text-[13px]">
          <span className="flex items-center gap-1 text-[#526579]">
            <ShieldCheck className="h-4 w-4 text-[#11664D]" />
            Online only
          </span>
          <Link href="/auth/a02-access" className="font-medium text-[#0859B6] hover:underline">
            Already registered? Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
