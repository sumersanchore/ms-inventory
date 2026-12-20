"use client";

import { useCallback, useEffect, useState } from "react";
import {
  drainActiveVault,
  getActiveVault,
  openOutbox,
  enqueueOfflineCommand,
  type OutboxCommand,
  type OutboxReply,
} from "@/offline";
import { panel, button, formData, Field, grid, type Data } from "./common";
type Entry = { cmd: OutboxCommand; state: string; reply: OutboxReply | undefined };
export function Queue({ data, refresh }: { data: Data; refresh: () => Promise<void> }) {
  const [rows, setRows] = useState<Entry[]>([]),
    [error, setError] = useState("");
  const load = useCallback(async () => {
    const vault = await getActiveVault();
    if (!vault) {
      setRows([]);
      return;
    }
    const store = await openOutbox(vault.vaultId, vault.key);
    try {
      const entries = [];
      for (const row of await store.list()) {
        const cmd = await store.readCommand(row.id, row.body);
        if (!["item.create.v1", "party.create.v1", "receipt.other.v1"].includes(cmd.type)) continue;
        entries.push({
          cmd,
          state: row.state,
          reply: row.reply ? await store.readReply(row.id, row.reply) : undefined,
        });
      }
      setRows(entries);
    } finally {
      store.close();
    }
  }, []);
  useEffect(() => {
    const sync = async () => {
      try {
        if (navigator.onLine) {
          await drainActiveVault();
          await refresh();
        }
        await load();
      } catch {
        setError("Unable to sync. Pending work remains on this device.");
      }
    };
    const start = setTimeout(
      () => void load().catch(() => setError("Unlock this device online.")),
      0,
    );
    const poll = setInterval(() => {
      if (navigator.onLine && document.visibilityState === "visible") {
        void load().catch(() => setRows([]));
      }
    }, 5000);
    window.addEventListener("online", sync);
    return () => {
      clearTimeout(start);
      clearInterval(poll);
      window.removeEventListener("online", sync);
    };
  }, [load, refresh]);
  async function append(cmd: OutboxCommand) {
    try {
      await enqueueOfflineCommand(cmd);
      await load();
      if (navigator.onLine) {
        await drainActiveVault();
        await load();
        await refresh();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Check the device queue");
    }
  }
  return (
    <section className={panel}>
      <div>
        <h2 className="type-subheading">Device queue</h2>
        <p className="mt-1 text-[13px] font-medium text-[#64748B]">
          Enroll this browser in Sync Centre while online. Only server receipts confirm stock.
        </p>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[13px] font-semibold text-[#B71C1C]"
        >
          {error}
        </p>
      )}
      {!rows.length && (
        <p className="rounded-[14px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-center text-[13px] font-medium text-[#64748B]">
          No local commands to show.
        </p>
      )}
      {rows
        .slice()
        .reverse()
        .map(({ cmd, state, reply }) => {
          const parent = rows.find((e) => cmd.dependsOn.includes(e.cmd.id));
          const match = (
            parent?.reply as OutboxReply & { extra?: { match?: { id: string; sku: string } } }
          )?.extra?.match;
          const target = data.items?.find((i) => i.id === match?.id);
          const compatible =
            target &&
            target.base_unit_id === parent?.cmd.data.baseUnitId &&
            target.tracking === "none" &&
            target.kind !== "service";
          const replaced = rows.some((r) => r.cmd.id === cmd.data.correctionId);
          return (
            <div key={cmd.id} className="space-y-3 border-t border-[#E2E8F0] pt-4">
              <p className="text-[14px] font-semibold text-[#0F172A]">
                {String(cmd.data.sku ?? cmd.data.name ?? "Receipt")} ·{" "}
                <span className="text-[#64748B]">
                  {replaced
                    ? "Retained original"
                    : parent && parent.state !== "applied"
                      ? "Blocked"
                      : state}
                </span>{" "}
                {reply?.message} {reply?.number}
              </p>
              {cmd.type === "item.create.v1" &&
                state === "pending" &&
                cmd.data.kind !== "service" &&
                cmd.data.tracking === "none" &&
                data.locations && (
                  <form
                    className={grid}
                    onSubmit={(e) => {
                      const f = formData(e);
                      void append({
                        id: crypto.randomUUID(),
                        type: "receipt.other.v1",
                        dependsOn: [cmd.id],
                        data: { ...f, itemId: cmd.data.id, correctionId: crypto.randomUUID() },
                      });
                    }}
                  >
                    <Field k="qty" type="number" label="Measured base quantity" />
                    <Field k="unitCost" type="number" label="Unit cost (₹)" />
                    <Field
                      k="locationId"
                      label="Sellable bin"
                      options={data.locations.filter(
                        (l) => l.bucket === "sellable" && !l.archived_at,
                      )}
                    />
                    <button className={button}>Queue dependent receipt</button>
                  </form>
                )}
              {cmd.type === "receipt.other.v1" && (
                <p className="text-[13px] font-medium text-[#64748B] tabular-nums">
                  {String(cmd.data.qty)} × ₹{String(cmd.data.unitCost)}
                </p>
              )}
              {match && !replaced && cmd.data.correctionId != null && (
                <button
                  type="button"
                  disabled={!compatible}
                  className={button}
                  onClick={() => {
                    const { correctionId, ...body } = cmd.data;
                    void append({
                      id: String(correctionId),
                      type: cmd.type,
                      dependsOn: [],
                      data: { ...body, itemId: match.id },
                    });
                  }}
                >
                  Relink to {match.sku} and submit unchanged measurements
                </button>
              )}
            </div>
          );
        })}
    </section>
  );
}
