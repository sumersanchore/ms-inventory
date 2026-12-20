"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from "lucide-react";

type ToastTone = "success" | "error" | "warning" | "info";

interface ToastItem {
  id: string;
  tone: ToastTone;
  title: string;
  description?: string | undefined;
}

interface ToastContextValue {
  push: (tone: ToastTone, title: string, description?: string) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  warning: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const push = useCallback(
    (tone: ToastTone, title: string, description?: string) => {
      const id = crypto.randomUUID();
      setItems((prev) => [...prev.slice(-4), { id, tone, title, description }]);
      setTimeout(() => remove(id), tone === "error" ? 6000 : 4000);
    },
    [remove],
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      push,
      success: (t, d) => push("success", t, d),
      error: (t, d) => push("error", t, d),
      warning: (t, d) => push("warning", t, d),
      info: (t, d) => push("info", t, d),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 right-4 z-[90] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 md:bottom-5 md:right-5 no-print"
      >
        {items.map((item) => {
          const Icon =
            item.tone === "success"
              ? CheckCircle2
              : item.tone === "error"
                ? AlertCircle
                : item.tone === "warning"
                  ? AlertTriangle
                  : Info;
          const border =
            item.tone === "success"
              ? "border-[#A7F3D0] bg-[#FFFFFF] text-[#0F172A]"
              : item.tone === "error"
                ? "border-[#FECACA] bg-[#FFFFFF] text-[#0F172A]"
                : item.tone === "warning"
                  ? "border-[#FDE68A] bg-[#FFFFFF] text-[#0F172A]"
                  : "border-[#BFDBFE] bg-[#FFFFFF] text-[#0F172A]";
          const iconBox =
            item.tone === "success"
              ? "bg-[#ECFDF5] text-[#11664D]"
              : item.tone === "error"
                ? "bg-[#FEF2F2] text-[#D32F2F]"
                : item.tone === "warning"
                  ? "bg-[#FFFBEB] text-[#92400E]"
                  : "bg-[#EFF6FF] text-[#0057A8]";
          return (
            <div
              key={item.id}
              role={item.tone === "error" ? "alert" : "status"}
              className={`animate-ds-pop pointer-events-auto flex items-start gap-3 rounded-[16px] border p-3.5 shadow-[var(--shadow-popover)] ${border}`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] ${iconBox}`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-[14px] font-bold leading-snug text-[#0F172A]">{item.title}</p>
                {item.description ? (
                  <p className="mt-0.5 text-[13px] font-medium text-[#64748B]">
                    {item.description}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => remove(item.id)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
