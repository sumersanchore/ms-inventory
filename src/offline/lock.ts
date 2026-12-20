export interface LockAcquireResult<T> {
  acquired: true;
  value: T;
}

export interface LockBusyResult {
  acquired: false;
}

/**
 * Coordinates exclusive foreground sync across browser tabs using the Web Locks API.
 * When navigator.locks is unavailable, callers must disable background/offline submission
 * until a fenced IndexedDB lease fallback is enabled.
 */
export async function withVaultSyncLock<T>(
  namespace: string,
  fn: () => Promise<T>,
): Promise<LockAcquireResult<T> | LockBusyResult> {
  if (typeof navigator === "undefined" || typeof navigator.locks === "undefined") {
    throw new Error("Single-writer Web Locks API required for offline sync");
  }

  return navigator.locks.request(
    `${namespace}.sync`,
    { ifAvailable: true },
    async (lock) => {
      if (!lock) {
        return { acquired: false };
      }
      const value = await fn();
      return { acquired: true, value };
    },
  );
}
