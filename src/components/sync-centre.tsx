"use client";

import React, { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { RefreshCw, ShieldCheck, WifiOff, X, ArrowRight } from "lucide-react";
import {
  drainActiveVault,
  enrollDeviceVault,
  getActiveVault,
  listVaultEntries,
  type DecryptedOutboxEntry,
  type EnrolledVaultRecord,
} from "@/offline";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function useOfflineSyncState() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  return { online };
}

export function SyncCentreDrawer({
  open,
  onClose,
  companyReady = true,
}: {
  open: boolean;
  onClose: () => void;
  companyReady?: boolean;
}) {
  const { online } = useOfflineSyncState();
  const [vault, setVault] = useState<EnrolledVaultRecord | null>(null);
  const [entries, setEntries] = useState<DecryptedOutboxEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [label, setLabel] = useState("Store Browser");
  const [consent, setConsent] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!companyReady) {
      setVault(null);
      setEntries([]);
      return;
    }
    try {
      const active = await getActiveVault();
      setVault(active);
      setEntries(active ? await listVaultEntries(active) : []);
    } catch {
      setVault(null);
      setEntries([]);
    }
  }, [companyReady]);

  const syncNow = useCallback(async () => {
    if (!companyReady) {
      setStatusNote("Complete Business Setup (A03) before enabling offline sync.");
      return;
    }
    if (!navigator.onLine) {
      setStatusNote("Offline — entries remain encrypted in IndexedDB until connected.");
      return;
    }
    setBusy(true);
    try {
      const outcome = await drainActiveVault();
      if (outcome === "no_vault") {
        setStatusNote("Device not enrolled for offline entry.");
      } else if (outcome === "paused") {
        setStatusNote("Sync paused — sign in or reauthorize this device.");
      } else if (outcome === "busy") {
        setStatusNote("Another tab is currently synchronizing this vault.");
      } else if (outcome === "retry") {
        setStatusNote("Temporary network/server issue — queued entries retained for retry.");
      } else {
        setStatusNote("Synchronization cycle complete.");
      }
      await refresh();
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : "Sync failed.");
    } finally {
      setBusy(false);
    }
  }, [companyReady, refresh]);

  useEffect(() => {
    if (!companyReady) return;
    const timer = window.setTimeout(() => {
      void refresh();
    }, 0);
    const onOnline = () => {
      void syncNow();
    };
    const poll = window.setInterval(() => {
      if (navigator.onLine && document.visibilityState === "visible") void syncNow();
    }, 60000);
    const lock = (e: StorageEvent) => {
      if (e.key === "ms-owner-lock") window.location.reload();
    };
    window.addEventListener("storage", lock);
    window.addEventListener("online", onOnline);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(poll);
      window.removeEventListener("storage", lock);
      window.removeEventListener("online", onOnline);
    };
  }, [companyReady, refresh, syncNow]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      void refresh();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, refresh]);

  async function handleEnroll(e: React.FormEvent) {
    e.preventDefault();
    if (!consent || !label.trim()) return;
    setBusy(true);
    setStatusNote(null);
    try {
      const enrolled = await enrollDeviceVault(label.trim());
      setVault(enrolled);
      setStatusNote(`Ready offline at rev ${enrolled.baseRev}.`);
      await refresh();
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : "Enrollment failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  const pendingCount = entries.filter((e) => e.state === "pending").length;
  const conflictCount = entries.filter(
    (e) => e.state === "conflict" || e.state === "rejected",
  ).length;
  const appliedCount = entries.filter((e) => e.state === "applied").length;

  return (
    <div
      className="animate-ds-fade fixed inset-0 z-[80] flex justify-end bg-[#141517]/40 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Sync Centre"
        className="animate-ds-drawer flex h-full w-full max-w-md flex-col rounded-l-[28px] border-l border-[#E2E2DD] bg-[#FFFFFF] p-6 shadow-[var(--shadow-popover)] overflow-y-auto"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2E2DD] pb-4">
          <div>
            <h2 className="text-[20px] font-bold tracking-[-0.03em] text-[#141517]">Sync Centre</h2>
            <p className="text-[13px] font-medium text-[#5A5F66]">
              Encrypted device vault & replay queue
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sync centre"
            className="flex h-10 w-10 items-center justify-center rounded-[5px] text-[#5A5F66] hover:bg-[#EFEFEC] hover:text-[#141517] cursor-pointer"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="mt-5 flex-1 space-y-4">
          <div className="rounded-[6px] border border-[#E2E2DD] bg-[#FAFAF8] p-4 text-[14px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#141517]">{online ? "Connected" : "Offline"}</span>
              {vault ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C5D6E6] bg-[#EEF3F8] px-2.5 py-0.5 text-[12px] font-bold text-[#0F4C81]">
                  <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Ready offline · rev {vault.baseRev}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7D1AE] bg-[#FBF5EB] px-2.5 py-0.5 text-[12px] font-bold text-[#9A5B00]">
                  <WifiOff className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Not enrolled
                </span>
              )}
            </div>
            {statusNote ? (
              <p className="mt-2.5 text-[13px] font-medium text-[#5A5F66]">{statusNote}</p>
            ) : null}
          </div>

          {!vault ? (
            <form
              onSubmit={handleEnroll}
              className="space-y-4 rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-5"
            >
              <div>
                <h3 className="text-[16px] font-bold tracking-[-0.02em] text-[#141517]">
                  Enable offline entry on this device
                </h3>
                <p className="mt-1 text-[13px] font-medium leading-relaxed text-[#5A5F66]">
                  Downloads a scoped baseline snapshot and wraps an AES-GCM vault in IndexedDB.
                  Never enable on shared devices.
                </p>
              </div>
              <label className="block text-[13px] font-bold text-[#141517]">
                Device label
                <input
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-[5px] border border-[#E2E2DD] bg-[#FFFFFF] px-3.5 text-[14px] font-medium text-[#22252A] focus:border-[#0F4C81] focus:outline-none focus:ring-4 focus:ring-[#0F4C81]/12"
                />
              </label>
              <label className="flex items-start gap-2.5 text-[13px] font-medium text-[#5A5F66] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded"
                />
                <span>
                  I understand this trusted browser stores encrypted pending work until synced.
                </span>
              </label>
              <button
                type="submit"
                disabled={busy || !online || !consent}
                className="min-h-[44px] w-full rounded-[5px] bg-[#0F4C81] px-4 text-[14px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
              >
                {busy ? "Enrolling..." : "Enable offline entry"}
              </button>
            </form>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-3.5">
                  <p className="text-[22px] font-extrabold tracking-[-0.04em] text-[#141517] tabular-nums">
                    {pendingCount}
                  </p>
                  <p className="text-[12px] font-bold text-[#5A5F66]">Pending</p>
                </div>
                <div className="rounded-[6px] border border-[#F0C9C6] bg-[#FDF2F1] p-3.5">
                  <p className="text-[22px] font-extrabold tracking-[-0.04em] text-[#B42318] tabular-nums">
                    {conflictCount}
                  </p>
                  <p className="text-[12px] font-bold text-[#911C13]">Needs review</p>
                </div>
                <div className="rounded-[6px] border border-[#C5D6E6] bg-[#EEF3F8] p-3.5">
                  <p className="text-[22px] font-extrabold tracking-[-0.04em] text-[#0F4C81] tabular-nums">
                    {appliedCount}
                  </p>
                  <p className="text-[12px] font-bold text-[#0F4C81]">Confirmed</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void syncNow()}
                disabled={busy || !online}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[5px] bg-[#0F4C81] px-4 text-[14px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  className={`h-4 w-4 ${busy ? "animate-spin" : ""}`}
                  strokeWidth={1.75}
                />
                {busy ? "Synchronizing..." : "Sync now"}
              </button>

              <div className="space-y-2.5">
                {entries.length === 0 ? (
                  <p className="rounded-[6px] border border-dashed border-[#C9C9C2] bg-[#FAFAF8] p-5 text-center text-[13px] font-medium text-[#5A5F66]">
                    No queued commands on this device.
                  </p>
                ) : (
                  entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-[6px] border border-[#E2E2DD] bg-[#FFFFFF] p-4 text-[13px]"
                    >
                      <div className="flex items-center justify-between gap-2 font-bold text-[#141517]">
                        <span className="truncate font-mono text-[12px]">
                          TEMP-{entry.id.slice(0, 6).toUpperCase()} · {entry.type}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                            entry.state === "applied"
                              ? "border-[#C5D6E6] bg-[#EEF3F8] text-[#0F4C81]"
                              : entry.state === "pending"
                                ? "border-[#E7D1AE] bg-[#FBF5EB] text-[#9A5B00]"
                                : "border-[#F0C9C6] bg-[#FDF2F1] text-[#911C13]"
                          }`}
                        >
                          {entry.state}
                        </span>
                      </div>
                      {entry.officialNumber ? (
                        <p className="mt-1.5 font-semibold text-[#0F4C81]">
                          Confirmed: {entry.officialNumber}
                        </p>
                      ) : null}
                      {entry.replyMessage ? (
                        <p className="mt-1.5 font-medium text-[#911C13]">
                          {entry.replyCode}: {entry.replyMessage}
                        </p>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>

        <div className="mt-5 border-t border-[#E2E2DD] pt-4">
          <Link
            href="/app/a06-quick"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#0F4C81] hover:text-[#0B3A63]"
          >
            Open Quick Entry (A06)
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </Link>
        </div>
      </section>
    </div>
  );
}
