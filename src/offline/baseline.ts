import type { SealedPayload } from "./types";
import { buildVaultNamespace, sealJson, unsealJson } from "./vault";
import { openOutbox } from "./outbox";

export function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
}
export async function unlock(deviceId: string, generation: string, vaultId: string) {
  const response = await fetch("/api/v1/catalog/unlock", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deviceId }),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok || generation !== data.generation)
    throw new Error("Vault locked. Check your session, lease and baseline.");
  const { buildVaultId } = await import("./vault");
  if ((await buildVaultId({ ...data.scope, origin: location.origin })) !== vaultId)
    throw new Error("Vault scope changed");
  const key = await crypto.subtle.importKey(
    "raw",
    Uint8Array.from(atob(data.key), (c) => c.charCodeAt(0)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  return { key, expires: Date.parse(data.expires) };
}
export async function persistBaseline(
  vaultId: string,
  key: CryptoKey,
  snapshotId: string,
  parts: { index: number; digest: string; count: number }[],
) {
  if (!parts.length) throw new Error("No baseline manifest");
  const ns = buildVaultNamespace(vaultId);
  const store = await openOutbox(vaultId, key);
  store.close();
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(ns);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    for (const [i, p] of parts.entries()) {
      const res = await fetch("/api/v1/sync/snapshots/" + snapshotId + "/parts/" + p.index, {
        cache: "no-store",
      });
      if (!res.ok || p.index !== i + 1) throw new Error("Incomplete snapshot");
      const { records } = await res.json();
      const content = canonical(records);
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
      if (
        !Array.isArray(records) ||
        records.length !== p.count ||
        Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, "0")).join("") !==
          p.digest
      )
        throw new Error("Baseline verification failed");
      const pk = snapshotId + "/" + p.index;
      const payload = await sealJson(ns, pk, key, records);
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("replica_a", "readwrite", { durability: "strict" });
        tx.objectStore("replica_a").put({ pk, payload });
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
      const stored = await new Promise<{ payload: SealedPayload } | undefined>((resolve, reject) => {
        const tx = db.transaction("replica_a", "readonly");
        const request = tx.objectStore("replica_a").get(pk);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      if (!stored || canonical(await unsealJson(ns, pk, key, stored.payload)) !== content) {
        throw new Error("Could not verify the stored baseline");
      }
    }
  } finally {
    db.close();
  }
}
