import { buildVaultId, generateNonExtractableVaultKey, openOutbox } from "./outbox-exports";
import { SyncTransportError, type OutboxCommand, type OutboxReply, type OutboxRow, type SyncDrainResult } from "./types";

const META_DB = "ms_inventory_vault_registry.v1";
const META_STORE = "vaults";

export interface EnrolledVaultRecord {
  id: "active";
  vaultId: string;
  companyId: string;
  actorId: string;
  deviceId: string;
  epoch: string;
  generation: string;
  baseRev: string;
  snapshotId: string;
  enrolledAt: string;
  key: CryptoKey;
}

export interface DecryptedOutboxEntry {
  seq: number | undefined;
  id: string;
  state: OutboxRow["state"];
  tries: number;
  next: number;
  type: string;
  replyCode?: string;
  replyMessage?: string;
  officialNumber?: string;
}

function openVaultRegistryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(META_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(META_STORE)) {
        req.result.createObjectStore(META_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open vault registry"));
  });
}

export async function getActiveVault(): Promise<EnrolledVaultRecord | null> {
  if (typeof indexedDB === "undefined") return null;
  const db = await openVaultRegistryDb();
  try {
    return await new Promise<EnrolledVaultRecord | null>((resolve, reject) => {
      const tx = db.transaction(META_STORE, "readonly");
      const req = tx.objectStore(META_STORE).get("active");
      req.onsuccess = () => resolve((req.result as EnrolledVaultRecord | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

async function saveActiveVault(record: EnrolledVaultRecord): Promise<void> {
  const db = await openVaultRegistryDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(META_STORE, "readwrite", { durability: "strict" });
      tx.objectStore(META_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to save vault record"));
    });
  } finally {
    db.close();
  }
}

export async function clearActiveVault(): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await openVaultRegistryDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(META_STORE, "readwrite", { durability: "strict" });
      tx.objectStore(META_STORE).delete("active");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function enrollDeviceVault(label: string): Promise<EnrolledVaultRecord> {
  const sessionRes = await fetch("/api/v1/auth/session");
  if (!sessionRes.ok) throw new Error("Sign in before enrolling this device.");
  const sessionJson = (await sessionRes.json()) as {
    user?: { principalId: string; companyId: string | null; accessEpoch: string | null };
  };
  const user = sessionJson.user;
  if (!user?.companyId || !user.accessEpoch) {
    throw new Error("Complete company setup before enrolling offline entry.");
  }

  const enrollRes = await fetch("/api/v1/devices", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ label, consent: true }),
  });
  const enrollJson = (await enrollRes.json()) as {
    ok?: boolean;
    message?: string;
    device?: { id: string; epoch: string };
  };
  if (!enrollRes.ok || !enrollJson.device) {
    throw new Error(enrollJson.message ?? "Device enrollment failed.");
  }

  const snapRes = await fetch("/api/v1/sync/snapshots", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deviceId: enrollJson.device.id, partSize: 100 }),
  });
  const snapJson = (await snapRes.json()) as {
    ok?: boolean;
    snapshotId?: string;
    generation?: string;
    baseRev?: string;
    partCount?: number;
    message?: string;
  };
  if (!snapRes.ok || !snapJson.snapshotId || !snapJson.generation) {
    throw new Error(snapJson.message ?? "Failed to create baseline snapshot.");
  }

  // Verify snapshot part 1 read-back before marking device offline-ready
  const partRes = await fetch(`/api/v1/sync/snapshots/${snapJson.snapshotId}/parts/1`);
  if (!partRes.ok) {
    throw new Error("Failed to download initial baseline snapshot part.");
  }

  const vaultId = await buildVaultId({
    origin: window.location.origin,
    companyId: user.companyId,
    actorId: user.principalId,
    deviceId: enrollJson.device.id,
    epoch: enrollJson.device.epoch,
  });

  const key = await generateNonExtractableVaultKey();
  const record: EnrolledVaultRecord = {
    id: "active",
    vaultId,
    companyId: user.companyId,
    actorId: user.principalId,
    deviceId: enrollJson.device.id,
    epoch: enrollJson.device.epoch,
    generation: snapJson.generation,
    baseRev: snapJson.baseRev ?? "0",
    snapshotId: snapJson.snapshotId,
    enrolledAt: new Date().toISOString(),
    key,
  };
  await saveActiveVault(record);
  // Warm IndexedDB object stores immediately
  const store = await openOutbox(vaultId, key);
  store.close();
  return record;
}

export async function enqueueOfflineCommand(cmd: OutboxCommand): Promise<string> {
  const vault = await getActiveVault();
  if (!vault) {
    throw new Error("This device is not enrolled for offline entry.");
  }
  const store = await openOutbox(vault.vaultId, vault.key);
  try {
    return await store.enqueue(cmd);
  } finally {
    store.close();
  }
}

export async function listVaultEntries(): Promise<DecryptedOutboxEntry[]> {
  const vault = await getActiveVault();
  if (!vault) return [];
  const store = await openOutbox(vault.vaultId, vault.key);
  try {
    const rows = await store.list();
    const out: DecryptedOutboxEntry[] = [];
    for (const row of rows) {
      const cmd = await store.readCommand(row.id, row.body);
      const reply = row.reply ? await store.readReply(row.id, row.reply) : undefined;
      out.push({
        seq: row.seq,
        id: row.id,
        state: row.state,
        tries: row.tries,
        next: row.next,
        type: cmd.type,
        ...(reply?.code ? { replyCode: reply.code } : {}),
        ...(reply?.message ? { replyMessage: reply.message } : {}),
        ...(reply?.number ? { officialNumber: reply.number } : {}),
      });
    }
    return out;
  } finally {
    store.close();
  }
}

export async function drainActiveVault(): Promise<SyncDrainResult | "no_vault"> {
  const vault = await getActiveVault();
  if (!vault) return "no_vault";

  const store = await openOutbox(vault.vaultId, vault.key);
  try {
    return await store.drain(async (cmd): Promise<OutboxReply> => {
      const response = await fetch("/api/v1/sync/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId: vault.deviceId,
          generation: vault.generation,
          commands: [
            {
              id: cmd.id,
              type: cmd.type,
              dependsOn: cmd.dependsOn,
              ...(cmd.capturedAt ? { capturedAt: cmd.capturedAt } : {}),
              data: cmd.data,
            },
          ],
        }),
      });

      if (response.status === 401 || response.status === 403 || response.status === 426) {
        throw new SyncTransportError(`Paused (${response.status})`, { pause: true });
      }
      if (response.status === 408 || response.status === 429 || response.status >= 500) {
        const retryAfter = Number(response.headers.get("retry-after") ?? "0") * 1000;
        throw new SyncTransportError(`Temporary error (${response.status})`, {
          retryAfterMs: Number.isFinite(retryAfter) ? retryAfter : 0,
        });
      }

      const json = (await response.json()) as {
        results?: OutboxReply[];
        message?: string;
        code?: string;
      };
      const first = json.results?.[0];
      if (!first) {
        return {
          id: cmd.id,
          status: "rejected",
          code: json.code ?? "INVALID_RESPONSE",
          message: json.message ?? "Unexpected server sync response",
        };
      }
      return first;
    });
  } finally {
    store.close();
  }
}
