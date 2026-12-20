"use client";

import React, { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { RefreshCw, ShieldCheck, WifiOff, X } from "lucide-react";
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
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  return { online };
}

export function SyncCentreDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { online } = useOfflineSyncState();
  const [vault, setVault] = useState<EnrolledVaultRecord | null>(null);
  const [entries, setEntries] = useState<DecryptedOutboxEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [label, setLabel] = useState("Store Browser");
  const [consent, setConsent] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [active, list] = await Promise.all([getActiveVault(), listVaultEntries()]);
      setVault(active);
      setEntries(list);
    } catch {
      setVault(null);
      setEntries([]);
    }
  }, []);

  const syncNow = useCallback(async () => {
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
  }, [refresh]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh();
    }, 0);
    const onOnline = () => {
      void syncNow();
    };
    const onFocus = () => {
      void refresh();
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh, syncNow]);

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
  const conflictCount = entries.filter((e) => e.state === "conflict" || e.state === "rejected").length;
  const appliedCount = entries.filter((e) => e.state === "applied").length;

  return (
    <div className="fixed inset-0 z-[80] flex justify-end bg-[#14263D]/35" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Sync Centre"
        className="flex h-full w-full max-w-md flex-col bg-white p-6 shadow-xl overflow-y-auto"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E1E7EF] pb-3">
          <h2 className="text-base font-semibold text-[#172B40]">Sync Centre</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sync centre"
            className="rounded-[6px] p-2 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 flex-1">
          <div className="rounded-[6px] border border-[#E1E7EF] bg-[#F5F7FA] p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#172B40]">
                {online ? "Connected" : "Offline"}
              </span>
              {vault ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#11664D]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Ready offline · rev {vault.baseRev}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#A15C05]">
                  <WifiOff className="h-3.5 w-3.5" />
                  Not enrolled
                </span>
              )}
            </div>
            {statusNote ? <p className="mt-2 text-xs text-[#526579]">{statusNote}</p> : null}
          </div>

          {!vault ? (
            <form onSubmit={handleEnroll} className="space-y-3 rounded-[6px] border border-[#E1E7EF] p-4">
              <h3 className="text-sm font-semibold text-[#172B40]">
                Enable offline entry on this device
              </h3>
              <p className="text-xs text-[#526579]">
                Downloads a scoped baseline snapshot and wraps an AES-GCM vault in IndexedDB. Never
                enable on shared devices.
              </p>
              <label className="block text-xs font-medium text-[#172B40]">
                Device label
                <input
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="mt-1 h-10 w-full rounded-[6px] border border-[#E1E7EF] px-3 text-sm"
                />
              </label>
              <label className="flex items-start gap-2 text-xs text-[#526579]">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I understand this trusted browser stores encrypted pending work until synced.
                </span>
              </label>
              <button
                type="submit"
                disabled={busy || !online || !consent}
                className="h-10 w-full rounded-[6px] bg-[#0859B6] px-4 text-sm font-medium text-white disabled:opacity-50"
              >
                {busy ? "Enrolling..." : "Enable offline entry"}
              </button>
            </form>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-[6px] border border-[#E1E7EF] p-2.5">
                  <p className="font-semibold text-[#172B40] tabular-nums">{pendingCount}</p>
                  <p className="text-[#526579]">Pending</p>
                </div>
                <div className="rounded-[6px] border border-[#E1E7EF] p-2.5">
                  <p className="font-semibold text-[#A12222] tabular-nums">{conflictCount}</p>
                  <p className="text-[#526579]">Needs review</p>
                </div>
                <div className="rounded-[6px] border border-[#E1E7EF] p-2.5">
                  <p className="font-semibold text-[#11664D] tabular-nums">{appliedCount}</p>
                  <p className="text-[#526579]">Confirmed</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void syncNow()}
                disabled={busy || !online}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[6px] bg-[#0859B6] px-4 text-sm font-medium text-white disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
                {busy ? "Synchronizing..." : "Sync now"}
              </button>

              <div className="space-y-2">
                {entries.length === 0 ? (
                  <p className="rounded-[6px] border border-dashed border-[#E1E7EF] p-4 text-center text-xs text-[#526579]">
                    No queued commands on this device.
                  </p>
                ) : (
                  entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-[6px] border border-[#E1E7EF] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between font-medium text-[#172B40]">
                        <span>
                          TEMP-{entry.id.slice(0, 6).toUpperCase()} · {entry.type}
                        </span>
                        <span
                          className={
                            entry.state === "applied"
                              ? "text-[#11664D]"
                              : entry.state === "pending"
                                ? "text-[#A15C05]"
                                : "text-[#A12222]"
                          }
                        >
                          {entry.state}
                        </span>
                      </div>
                      {entry.officialNumber ? (
                        <p className="mt-1 text-[#11664D]">Confirmed: {entry.officialNumber}</p>
                      ) : null}
                      {entry.replyMessage ? (
                        <p className="mt-1 text-[#A12222]">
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

        <div className="border-t border-[#E1E7EF] pt-3">
          <Link
            href="/app/a06-quick"
            onClick={onClose}
            className="text-sm font-medium text-[#0859B6] hover:underline"
          >
            Open Quick Entry (A06)
          </Link>
        </div>
      </section>
    </div>
  );
}
