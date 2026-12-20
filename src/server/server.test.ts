import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  ConflictAppError,
  createLogger,
  handleRouteError,
  isPollerRunning,
  parseJsonBody,
  redactString,
  startJobPoller,
  stopJobPoller,
} from "./index";

describe("server logging, errors, and poller", () => {
  it("redacts database URLs, secrets, and PII keys in logs", () => {
    const lines: string[] = [];
    const logger = createLogger("info", (line) => lines.push(line));

    logger.info("test.event", {
      databaseUrl: "postgresql://postgres:supersecret@db.example.com:5432/app",
      nested: {
        password: "my-password",
        gstin: "27ABCDE1234F1Z5",
        safeField: "visible-value",
      },
      connectionHint: redactString("postgresql://inv_app:p4ss@localhost:5432/ms"),
    });

    expect(lines).toHaveLength(1);
    const parsed = JSON.parse(lines[0] ?? "{}") as Record<string, unknown>;
    expect(JSON.stringify(parsed)).not.toContain("supersecret");
    expect(JSON.stringify(parsed)).not.toContain("my-password");
    expect(JSON.stringify(parsed)).not.toContain("27ABCDE1234F1Z5");
    expect(JSON.stringify(parsed)).not.toContain("p4ss");
    expect(parsed.connectionHint).toBe("postgresql://[REDACTED]@localhost:5432/ms");
  });

  it("formats AppError responses without leaking internals", async () => {
    const logger = createLogger("error", () => {});
    const res = handleRouteError(
      new ConflictAppError("Payload mismatch", "ID_REUSED"),
      "req-12345678",
      logger,
    );
    expect(res.status).toBe(409);
    expect(res.headers.get("x-request-id")).toBe("req-12345678");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = (await res.json()) as { ok: boolean; error: { code: string } };
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("ID_REUSED");
  });

  it("rejects oversized or invalid JSON request bodies", async () => {
    const schema = z.strictObject({ name: z.string() });
    const req = new Request("http://localhost/test", {
      method: "POST",
      body: JSON.stringify({ name: "a".repeat(200) }),
    });
    await expect(parseJsonBody(req, schema, 50)).rejects.toThrow(/exceeds 50 bytes/);
  });

  it("respects JOB_POLLER_ENABLED=false and lifecycle start/stop", async () => {
    const logger = createLogger("error", () => {});
    expect(startJobPoller({ enabled: false, intervalMs: 5000, logger }).started).toBe(false);
    expect(isPollerRunning()).toBe(false);

    expect(startJobPoller({ enabled: true, intervalMs: 5000, logger }).started).toBe(true);
    expect(isPollerRunning()).toBe(true);
    await stopJobPoller(logger);
    expect(isPollerRunning()).toBe(false);
  });
});
