import type { SyncCommandOutcome } from "@/validations";

export type OutboxRowState = "pending" | SyncCommandOutcome;

export interface SealedPayload {
  iv: Uint8Array<ArrayBuffer>;
  data: ArrayBuffer;
}

export interface OutboxCommand<TData = Record<string, unknown>> {
  id: string;
  type: string;
  dependsOn: string[];
  capturedAt?: string;
  data: TData;
}

export interface OutboxReply {
  id: string;
  status: SyncCommandOutcome;
  code?: string;
  message?: string;
  documentId?: string;
  number?: string;
  rev?: string;
  details?: Record<string, unknown>;
}

export interface OutboxRow {
  seq?: number;
  id: string;
  body: SealedPayload;
  reply?: SealedPayload;
  state: OutboxRowState;
  tries: number;
  next: number;
}

export type SyncDrainResult = "busy" | "paused" | "retry" | "scanned";

export class SyncTransportError extends Error {
  public readonly pause: boolean;
  public readonly retryAfterMs: number;

  constructor(message: string, options: { pause?: boolean; retryAfterMs?: number } = {}) {
    super(message);
    this.name = "SyncTransportError";
    this.pause = options.pause ?? false;
    this.retryAfterMs = options.retryAfterMs ?? 0;
  }
}

export type SendCommandFn = (cmd: OutboxCommand) => Promise<OutboxReply>;

export interface OutboxStore {
  readonly namespace: string;
  enqueue(cmd: OutboxCommand): Promise<string>;
  drain(send: SendCommandFn): Promise<SyncDrainResult>;
  list(): Promise<OutboxRow[]>;
  readCommand(id: string, blob: SealedPayload): Promise<OutboxCommand>;
  readReply(id: string, blob: SealedPayload): Promise<OutboxReply>;
  close(): void;
}

export interface VaultScope {
  origin: string;
  companyId: string;
  actorId: string;
  deviceId: string;
  epoch: string;
}

export interface VaultMetadata {
  vaultId: string;
  scope: VaultScope;
  unlockMethod: "webauthn-prf" | "online-only";
  schemaVersion: number;
  buildVersion: string;
  leaseExpiresAt: string;
}

export type ReplicaSlot = "slot_a" | "slot_b";

export interface SyncCheckpoint {
  generation: string;
  cursorRev: string;
  snapshotId: string | null;
  activeSlot: ReplicaSlot;
  updatedAt: string;
}

export interface LocalDraft {
  id: string;
  screenId: string;
  updatedAt: string;
  body: SealedPayload;
}

export interface PendingAttachment {
  id: string;
  commandId: string;
  mime: string;
  sizeBytes: number;
  digest: string;
  uploadState: "queued" | "uploading" | "staged" | "failed";
  blob: SealedPayload;
}

export interface SyncBroadcastMessage {
  type: "outbox_updated" | "sync_started" | "sync_finished" | "vault_locked" | "vault_revoked";
  vaultId: string;
  at: string;
}

export interface OfflineCapabilities {
  indexedDb: boolean;
  webCrypto: boolean;
  webLocks: boolean;
  storagePersist: boolean;
  storageEstimate: boolean;
  broadcastChannel: boolean;
  readyForOfflineStorage: boolean;
}
