"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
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

  const value: ToastContextValue = {
    push,
    success: (t, d) => push("success", t, d),
    error: (t, d) => push("error", t, d),
    warning: (t, d) => push("warning", t, d),
    info: (t, d) => push("info", t, d),
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 right-4 z-[90] flex w-full max-w-sm flex-col gap-2 md:bottom-4 no-print"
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
              ? "border-[#11664D]/30 bg-white text-[#172B40]"
              : item.tone === "error"
                ? "border-[#A12222]/30 bg-white text-[#172B40]"
                : item.tone === "warning"
                  ? "border-[#A15C05]/30 bg-white text-[#172B40]"
                  : "border-[#0859B6]/30 bg-white text-[#172B40]";
          const iconColor =
            item.tone === "success"
              ? "text-[#11664D]"
              : item.tone === "error"
                ? "text-[#A12222]"
                : item.tone === "warning"
                  ? "text-[#A15C05]"
                  : "text-[#0859B6]";
          return (
            <div
              key={item.id}
              role={item.tone === "error" ? "alert" : "status"}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-[6px] border px-3.5 py-3 shadow-md ${border}`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium leading-tight">{item.title}</p>
                {item.description ? (
                  <p className="mt-0.5 text-[12px] text-[#526579]">{item.description}</p>
                ) : null}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => remove(item.id)}
                className="rounded p-0.5 text-[#526579] hover:bg-slate-100"
              >
                <X className="h-3.5 w-3.5" />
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
