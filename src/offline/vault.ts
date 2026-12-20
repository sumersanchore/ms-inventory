import type { OfflineCapabilities, SealedPayload, VaultScope } from "./types";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/**
 * Derives a deterministic, opaque vault identifier scoped to
 * (origin, companyId, actorId, deviceId, epoch) using SHA-256.
 */
export async function buildVaultId(scope: VaultScope): Promise<string> {
  const canonical = [
    scope.origin,
    scope.companyId,
    scope.actorId,
    scope.deviceId,
    scope.epoch,
  ].join("|");
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(canonical));
  const bytes = new Uint8Array(digest);
  return Array.from(bytes.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function buildVaultNamespace(vaultId: string): string {
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(vaultId)) {
    throw new Error("Invalid vault identifier");
  }
  return `industrial.v1.${vaultId}`;
}

export async function generateNonExtractableVaultKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function sealJson<T>(
  namespace: string,
  recordId: string,
  key: CryptoKey,
  value: T,
): Promise<SealedPayload> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const additionalData = encoder.encode(`${namespace}|${recordId}`);
  const plaintext = encoder.encode(JSON.stringify(value));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData },
    key,
    plaintext,
  );
  return { iv, data };
}

export async function unsealJson<T>(
  namespace: string,
  recordId: string,
  key: CryptoKey,
  blob: SealedPayload,
): Promise<T> {
  const additionalData = encoder.encode(`${namespace}|${recordId}`);
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: blob.iv, additionalData },
    key,
    blob.data,
  );
  return JSON.parse(decoder.decode(plaintext)) as T;
}

export function checkOfflineCapabilities(): OfflineCapabilities {
  const hasIdb = typeof indexedDB !== "undefined";
  const hasCrypto = typeof crypto !== "undefined" && typeof crypto.subtle !== "undefined";
  const hasLocks = typeof navigator !== "undefined" && typeof navigator.locks !== "undefined";
  const hasStorage = typeof navigator !== "undefined" && typeof navigator.storage !== "undefined";
  const hasPersist = hasStorage && typeof navigator.storage.persist === "function";
  const hasEstimate = hasStorage && typeof navigator.storage.estimate === "function";
  const hasBroadcast = typeof BroadcastChannel !== "undefined";

  return {
    indexedDb: hasIdb,
    webCrypto: hasCrypto,
    webLocks: hasLocks,
    storagePersist: hasPersist,
    storageEstimate: hasEstimate,
    broadcastChannel: hasBroadcast,
    readyForOfflineStorage: hasIdb && hasCrypto && hasLocks,
  };
}
