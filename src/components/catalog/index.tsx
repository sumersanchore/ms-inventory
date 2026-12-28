"use client";
import { useCallback, useEffect, useState } from "react";
import { PageHeader, LoadingSkeleton } from "@/components/primitives";
import { useOfflineSyncState } from "@/components/sync-centre";
import { request, useSend, Summary, button, type Data, type Submit } from "./common";
import { Masters } from "./masters";
import { Configure } from "./configure";
import { Migration } from "./migration";
import { Queue } from "./queue";
import { enqueueOfflineCommand } from "@/offline";
const titles = [
  "",
  "Item",
  "Item purchasing and pricing",
  "Groups and variants",
  "Categories and brands",
  "Specifications",
  "Units and conversion",
  "Warehouse and bin",
  "Contacts",
  "Price list",
  "Employee and department",
  "Import wizard",
  "Opening balances",
];
const paths = [
  "",
  "items units taxonomy locations parties",
  "items parties locations",
  "items units",
  "taxonomy",
  "taxonomy",
  "items units",
  "locations",
  "parties",
  "price-lists items parties units",
  "employees",
  "",
  "items units parties locations taxonomy",
];
export function Catalog({ screen }: { screen: number }) {
  const [data, setData] = useState<Data>(),
    [loadError, setLoadError] = useState(""),
    [revision, refresh] = useState(0),
    [queued, setQueued] = useState(""),
    [localFail, setLocalFail] = useState("");
  const { online } = useOfflineSyncState();
  const load = useCallback(async () => {
    try {
      const calls = (paths[screen] ?? "")
        .split(" ")
        .filter(Boolean)
        .map((p) => request("masters/" + p));
      if (screen === 12) calls.push(request("openings"));
      setData(Object.assign({}, ...(await Promise.all(calls))));
      setLoadError("");
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Unable to load records");
    }
  }, [screen]);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (navigator.onLine) void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load, online, revision]);
  const form = useSend(() => refresh((n) => n + 1));
  const queue = screen === 1 || screen === 8;
  const send: Submit = async (path, body, version, preview) => {
    setLocalFail("");
    setQueued("");
    if (navigator.onLine) return form.send(path, body, version, preview);
    try {
      if (!queue || version || body.creditDays != null || body.creditLimit != null)
        throw new Error("Edits and credit terms require online review");
      const id = crypto.randomUUID();
      await enqueueOfflineCommand({
        id,
        type: screen === 1 ? "item.create.v1" : "party.create.v1",
        dependsOn: [],
        capturedAt: new Date().toISOString(),
        data: { ...body, id },
      });
      setQueued(id);
      return { id } as Awaited<ReturnType<Submit>>;
    } catch (e) {
      setLocalFail(e instanceof Error ? e.message : "Local save failed");
      throw e;
    }
  };
  return (
    <div className="min-w-0 space-y-5 text-[14px] text-[#22252A]">
      <PageHeader
        screenId={"M" + String(screen).padStart(2, "0")}
        title={titles[screen]!}
        offlineMode={queue ? "Queue" : "Online"}
        actions={
          <button className={button} disabled={!online || form.busy} onClick={() => void load()}>
            Refresh
          </button>
        }
      />
      {!online && (
        <p
          role="status"
          className="rounded-[5px] border border-[#E7D1AE] bg-[#FBF5EB] px-4 py-3 text-[14px] font-semibold text-[#9A5B00]"
        >
          {queue
            ? "Only new records can be queued on an enrolled device."
            : "Reconnect before saving. Your entries remain here."}
        </p>
      )}
      {(loadError || localFail || form.error) && (
        <p
          role="alert"
          className="rounded-[5px] border border-[#F0C9C6] bg-[#FDF2F1] px-4 py-3 text-[14px] font-semibold text-[#911C13]"
        >
          {localFail || form.error || loadError}
        </p>
      )}
      {form.result && !queued && (
        <div className="space-y-3">
          <p
            role="status"
            className="rounded-[5px] border border-[#C5D6E6] bg-[#EEF3F8] px-4 py-2.5 text-[14px] font-bold text-[#0F4C81]"
          >
            Saved on server
          </p>
          <Summary result={form.result} />
        </div>
      )}
      {queued && (
        <p
          role="status"
          className="rounded-[5px] border border-[#E7D1AE] bg-[#FBF5EB] px-4 py-3 text-[14px] font-bold text-[#9A5B00]"
        >
          Saved locally · Awaiting confirmation
        </p>
      )}
      {data ? (
        <fieldset className="min-w-0 space-y-5" disabled={form.busy || (!online && !queue)}>
          {screen >= 11 ? (
            <Migration screen={screen} data={data} send={send} />
          ) : queue ? (
            <Masters screen={screen} data={data} send={send} />
          ) : (
            <Configure screen={screen} data={data} send={send} />
          )}
        </fieldset>
      ) : (
        !loadError && <LoadingSkeleton rows={5} />
      )}
      {queue && data && <Queue key={queued} data={data} refresh={load} />}
    </div>
  );
}
