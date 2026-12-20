import { withVaultSyncLock } from "./lock";
import type {
  OutboxCommand,
  OutboxReply,
  OutboxRow,
  OutboxStore,
  SealedPayload,
  SendCommandFn,
  SyncDrainResult,
} from "./types";
import { buildVaultNamespace, sealJson, unsealJson } from "./vault";

const VALID_OUTCOMES = new Set(["applied", "conflict", "rejected"]);

export const VAULT_DB_SCHEMA_VERSION = 1;

/**
 * Opens an encrypted IndexedDB vault for offline commands and future replica/draft/checkpoint stores.
 * Ported and typed from the reference module in dev-docs/offline/offline.mjs.
 */
export async function openOutbox(vaultId: string, key: CryptoKey): Promise<OutboxStore> {
  const ns = buildVaultNamespace(vaultId);

  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(ns, VAULT_DB_SCHEMA_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains("outbox")) {
        const outbox = database.createObjectStore("outbox", {
          keyPath: "seq",
          autoIncrement: true,
        });
        outbox.createIndex("command", "id", { unique: true });
      }
      if (!database.objectStoreNames.contains("sync_state")) {
        database.createObjectStore("sync_state", { keyPath: "key" });
      }
      if (!database.objectStoreNames.contains("drafts")) {
        database.createObjectStore("drafts", { keyPath: "id" });
      }
      if (!database.objectStoreNames.contains("attachments")) {
        database.createObjectStore("attachments", { keyPath: "id" });
      }
      if (!database.objectStoreNames.contains("replica_a")) {
        database.createObjectStore("replica_a", { keyPath: "pk" });
      }
      if (!database.objectStoreNames.contains("replica_b")) {
        database.createObjectStore("replica_b", { keyPath: "pk" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB vault"));
    request.onblocked = () => reject(new Error("Close other tabs to upgrade offline vault"));
  });

  db.onversionchange = () => {
    db.close();
  };

  function runOutboxTx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const tx = db.transaction("outbox", mode, { durability: "strict" });
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
      const req = fn(tx.objectStore("outbox"));
      tx.oncomplete = () => resolve(req.result);
    });
  }

  async function enqueue(cmd: OutboxCommand): Promise<string> {
    if (!cmd.id || !cmd.type || !Array.isArray(cmd.dependsOn)) {
      throw new Error("Invalid outbox command envelope");
    }
    const body = await sealJson(ns, cmd.id, key, cmd);
    const row: OutboxRow = {
      id: cmd.id,
      body,
      state: "pending",
      tries: 0,
      next: 0,
    };
    await runOutboxTx("readwrite", (store) => store.add(row));
    return cmd.id;
  }

  const list = (): Promise<OutboxRow[]> =>
    runOutboxTx("readonly", (store) => store.getAll() as IDBRequest<OutboxRow[]>);

  const put = (row: OutboxRow): Promise<IDBValidKey> =>
    runOutboxTx("readwrite", (store) => store.put(row));

  async function drain(send: SendCommandFn): Promise<SyncDrainResult> {
    const lockResult = await withVaultSyncLock<SyncDrainResult>(ns, async () => {
      const rows = await list();
      const applied = new Set(rows.filter((r) => r.state === "applied").map((r) => r.id));

      for (const row of rows) {
        if (row.state !== "pending" || row.next > Date.now()) {
          continue;
        }
        const cmd = await unsealJson<OutboxCommand>(ns, row.id, key, row.body);
        if (cmd.id !== row.id) {
          throw new Error("Outbox envelope identity mismatch");
        }
        if (cmd.dependsOn.some((depId) => !applied.has(depId))) {
          continue;
        }

        let reply: OutboxReply;
        try {
          reply = await send(cmd);
        } catch (err) {
          const transportErr = err as { pause?: boolean; retryAfterMs?: number };
          if (transportErr?.pause) {
            return "paused";
          }
          row.tries += 1;
          const expWait = Math.random() * Math.min(300_000, 1000 * 2 ** Math.min(row.tries, 9));
          row.next = Date.now() + Math.max(1000, expWait, transportErr?.retryAfterMs ?? 0);
          await put(row);
          return "retry";
        }

        if (reply.id !== cmd.id || !VALID_OUTCOMES.has(reply.status)) {
          throw new Error("Invalid server sync reply");
        }

        row.reply = await sealJson(ns, row.id, key, reply);
        row.state = reply.status;
        // Commit state only after sealed reply is ready; a crash before this keeps row pending.
        await put(row);
        if (row.state === "applied") {
          applied.add(row.id);
        }
      }

      return "scanned";
    });

    if (!lockResult.acquired) {
      return "busy";
    }
    return lockResult.value;
  }

  return {
    namespace: ns,
    enqueue,
    drain,
    list,
    readCommand: (id: string, blob: SealedPayload) => unsealJson<OutboxCommand>(ns, id, key, blob),
    readReply: (id: string, blob: SealedPayload) => unsealJson<OutboxReply>(ns, id, key, blob),
    close: () => db.close(),
  };
}
