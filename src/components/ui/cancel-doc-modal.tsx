"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";

interface CancelDocModalProps {
  open: boolean;
  docNumber: string;
  docLabel?: string;
  description?: string;
  busy?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
}

/**
 * Styled confirmation modal for cancelling any business document with an optional audit reason.
 * Replaces raw browser window.confirm() dialogs.
 */
export function CancelDocModal({
  open,
  docNumber,
  docLabel = "document",
  description,
  busy = false,
  onClose,
  onConfirm,
}: CancelDocModalProps) {
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void onConfirm(reason.trim() || "Cancelled by user");
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-doc-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-[6px] border border-[#E2E2DD] bg-white shadow-[var(--shadow-popover)] overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E2DD] bg-[#FDF5F5] px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] bg-[#FEE4E2] text-[#A12222]">
              <AlertTriangle className="h-4 w-4" strokeWidth={2} />
            </span>
            <div>
              <h2 id="cancel-doc-title" className="text-[15px] font-bold text-[#141517]">
                Cancel {docNumber}?
              </h2>
              <p className="mt-0.5 text-[12px] text-[#5A5F66]">
                {description ??
                  `This marks the ${docLabel} as cancelled in the audit log. Posted stock and open balance entries are automatically reversed.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            disabled={busy}
            onClick={onClose}
            className="rounded-[5px] p-1 text-[#5A5F66] hover:bg-white/80 cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-2">
          <label htmlFor="cancel-doc-reason" className="block text-[12px] font-semibold text-[#22252A]">
            Reason for cancellation <span className="font-normal text-[#6B7280]">(saved to audit log)</span>
          </label>
          <textarea
            id="cancel-doc-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Wrong rate, duplicate entry, customer cancelled order"
            className="w-full rounded-[5px] border border-[#E2E2DD] bg-white px-3 py-2 text-[13px] text-[#141517] placeholder:text-[#94A3B8] focus:border-[#A12222] focus:outline-none"
            autoFocus
          />
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E2E2DD] bg-[#FAFAF8] px-5 py-3">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="rounded-[5px] border border-[#E2E2DD] bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[#22252A] hover:bg-[#F3F3F0] cursor-pointer disabled:opacity-50"
          >
            Keep {docLabel}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-[5px] bg-[#A12222] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-[#841A1A] cursor-pointer disabled:opacity-50"
          >
            {busy ? "Cancelling..." : "Confirm cancel"}
          </button>
        </div>
      </form>
    </div>
  );
}
