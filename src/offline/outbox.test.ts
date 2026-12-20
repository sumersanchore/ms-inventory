import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  SyncTransportError,
  buildVaultId,
  generateNonExtractableVaultKey,
  openOutbox,
} from "./index";

describe("encrypted IndexedDB outbox", () => {
  beforeEach(() => {
    // Provide a single-process Web Locks mock in Node Vitest environment;
    // real browser navigator.locks is verified separately in Playwright E2E.
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {
        locks: {
          async request(_name: string, _opts: unknown, cb: (lock: object) => Promise<unknown>) {
            return cb({});
          },
        },
      },
    });
  });

  it("derives isolated opaque vault IDs across companies, actors, devices, and epochs", async () => {
    const base = {
      origin: "https://app.example.com",
      companyId: "11111111-1111-4111-8111-111111111111",
      actorId: "22222222-2222-4222-8222-222222222222",
      deviceId: "33333333-3333-4333-8333-333333333333",
      epoch: "1",
    };
    const v1 = await buildVaultId(base);
    const v2 = await buildVaultId({ ...base, epoch: "2" });
    const v3 = await buildVaultId({
      ...base,
      companyId: "99999999-9999-4999-8999-999999999999",
    });

    expect(v1).toHaveLength(32);
    expect(v1).not.toBe(v2);
    expect(v1).not.toBe(v3);
  });

  it("encrypts payloads, enforces dependencies, handles pause/conflict, and skips applied rows", async () => {
    const key = await generateNonExtractableVaultKey();
    const outbox = await openOutbox("unit_test_vault_01", key);

    try {
      await outbox.enqueue({
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        type: "quick.v1",
        dependsOn: [],
        data: { secretBusinessNote: "Test oil 60 INR" },
      });
      await outbox.enqueue({
        id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        type: "quick.v1",
        dependsOn: ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"],
        data: { action: "consume" },
      });
      await outbox.enqueue({
        id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        type: "quick.v1",
        dependsOn: [],
        data: { action: "consume" },
      });
      await outbox.enqueue({
        id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        type: "quick.v1",
        dependsOn: ["cccccccc-cccc-4ccc-8ccc-cccccccccccc"],
        data: { action: "consume" },
      });

      const rawBefore = await outbox.list();
      expect(rawBefore).toHaveLength(4);
      // Verify plaintext business data is encrypted inside IndexedDB row
      expect(JSON.stringify(rawBefore)).not.toContain("Test oil 60 INR");

      // Pause on auth failure without losing queued rows
      const pauseOutcome = await outbox.drain(async () => {
        throw new SyncTransportError("Unauthorized", { pause: true });
      });
      expect(pauseOutcome).toBe("paused");

      // Drain: a -> applied, b -> applied, c -> conflict, d -> remains pending (blocked by c)
      const sentIds: string[] = [];
      const drainOutcome = await outbox.drain(async (cmd) => {
        sentIds.push(cmd.id);
        return {
          id: cmd.id,
          status: cmd.id === "cccccccc-cccc-4ccc-8ccc-cccccccccccc" ? "conflict" : "applied",
        };
      });
      expect(drainOutcome).toBe("scanned");
      expect(sentIds).toEqual([
        "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      ]);

      const rowsAfter = await outbox.list();
      expect(rowsAfter.map((r) => r.state)).toEqual(["applied", "applied", "conflict", "pending"]);

      // Decrypted command matches original data
      const decryptedA = await outbox.readCommand(rowsAfter[0]!.id, rowsAfter[0]!.body);
      expect(decryptedA.data.secretBusinessNote).toBe("Test oil 60 INR");

      // Subsequent drain must not resend already-applied or blocked rows
      const resent: string[] = [];
      await outbox.drain(async (cmd) => {
        resent.push(cmd.id);
        return { id: cmd.id, status: "applied" };
      });
      expect(resent).toEqual([]);
    } finally {
      outbox.close();
    }
  });
});
