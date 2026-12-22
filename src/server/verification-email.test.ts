import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as register } from "@/app/api/v1/auth/register/route";
import { POST as resend } from "@/app/api/v1/auth/verify/resend/route";

const database = vi.hoisted(() => {
  const transactionQuery = vi.fn();
  const release = vi.fn();
  return {
    transactionQuery,
    release,
    pool: { connect: vi.fn(async () => ({ query: transactionQuery, release })), query: vi.fn() },
  };
});
vi.mock("./runtime", () => ({ getSharedPool: () => database.pool }));

const email = "owner@example.test";

function post(path: string, body: Record<string, unknown>, cookie?: string) {
  const origin = "https://ms-inv.vercel.app";
  const headers = new Headers({ Origin: origin, "Content-Type": "application/json" });
  if (cookie) headers.set("Cookie", cookie);
  return new NextRequest(`${origin}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
}

const registerOwner = () => register(post("/api/v1/auth/register", {
  name: "Test Owner", email, password: "fixture-password", terms: true,
}));

describe("hosted owner verification email", () => {
  const send = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", send);
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
    vi.stubEnv("IDENTITY_LOCAL_PREVIEW", "true");
    vi.stubEnv("IDENTITY_RESEND_API_KEY", "fixture-key");
    vi.stubEnv("IDENTITY_EMAIL_FROM", "verify@example.test");
    database.pool.query.mockResolvedValue({ rows: [{ attempts: 1 }] });
    database.transactionQuery.mockResolvedValue({ rows: [{ principal_id: "test-id", conflict: false }] });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    database.transactionQuery.mockReset();
    send.mockReset();
  });

  it("refuses hosted registration with missing delivery configuration even if local preview is enabled", async () => {
    vi.stubEnv("IDENTITY_RESEND_API_KEY", undefined);
    vi.stubEnv("IDENTITY_EMAIL_FROM", undefined);
    expect((await registerOwner()).status).toBe(503);
    expect(database.pool.connect).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("sends the code whose hash is stored and returns no code or session in the signup response", async () => {
    send.mockResolvedValue(Response.json({ id: "provider-receipt" }));
    const result = await registerOwner();
    expect(result.status).toBe(201);
    expect(await result.json()).toEqual({ ok: true, email, verificationRequired: true, deliveryMode: "email" });
    expect(result.headers.get("set-cookie")).toBeNull();
    const [url, options] = send.mock.calls[0]!;
    expect(url).toBe("https://api.resend.com/emails");
    const message = JSON.parse(String(options?.body)) as { from: string; to: string[]; text: string };
    expect(message).toMatchObject({ from: "verify@example.test", to: [email] });
    const code = message.text.match(/\b\d{6}\b/)?.[0];
    expect(code).toBeDefined();
    expect(database.transactionQuery.mock.calls[1]?.[1]?.[4]).toBe(createHash("sha256").update(code!).digest("hex"));
    expect(database.transactionQuery).toHaveBeenLastCalledWith("COMMIT");
  });

  it("rolls back signup when the provider rejects the message", async () => {
    send.mockResolvedValue(new Response(null, { status: 403 }));
    expect((await registerOwner()).status).toBe(503);
    expect(database.transactionQuery).toHaveBeenLastCalledWith("ROLLBACK");
    expect(database.release).toHaveBeenCalled();
  });

  it("uses the same public signup response for an existing email without sending another code", async () => {
    database.transactionQuery.mockResolvedValue({ rows: [{ principal_id: null, conflict: true }] });
    const response = await registerOwner();
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true, email, verificationRequired: true, deliveryMode: "email" });
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it("rolls back a resend when the provider is unavailable", async () => {
    database.pool.query.mockResolvedValue({ rows: [{ principal_id: "test-id", email, email_verified_at: null }] });
    database.transactionQuery.mockResolvedValue({ rows: [{ issued: true }] });
    send.mockRejectedValue(new Error("Provider offline"));
    const response = await resend(post("/api/v1/auth/verify/resend", { email }, "ms_session=fixture-token"));
    expect(response.status).toBe(503);
    expect(send).toHaveBeenCalledTimes(1);
    expect(database.transactionQuery).toHaveBeenLastCalledWith("ROLLBACK");
    expect(database.release).toHaveBeenCalled();
  });
});

describe("local account creation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("VERCEL_ENV", undefined);
    vi.stubEnv("VERCEL_URL", undefined);
    vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("IDENTITY_RESEND_API_KEY", undefined);
    vi.stubEnv("IDENTITY_EMAIL_FROM", undefined);
    database.pool.query.mockResolvedValue({ rows: [{ attempts: 1 }] });
    database.transactionQuery.mockResolvedValue({ rows: [{ principal_id: "test-id", conflict: false, verified: true }] });
  });

  afterEach(() => vi.unstubAllEnvs());

  it("verifies the new owner and creates a session in the registration transaction", async () => {
    const response = await registerOwner();
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ emailVerified: true, verificationRequired: false, deliveryMode: "local_direct" });
    expect(response.headers.get("set-cookie")).toContain("ms_session=");
    expect(database.transactionQuery.mock.calls.map((call) => call[0])).toEqual([
      "BEGIN",
      "SELECT * FROM inv.auth_register_owner($1, $2, $3, $4, $5)",
      "SELECT inv.auth_verify_email($1, $2) AS verified",
      "SELECT inv.auth_create_session($1, $2, 14)",
      "COMMIT",
    ]);
  });

  it("rolls back if local verification fails", async () => {
    database.transactionQuery.mockImplementation(async (sql: string) => ({
      rows: sql.includes("auth_register_owner") ? [{ principal_id: "test-id", conflict: false }]
        : sql.includes("auth_verify_email") ? [{ verified: false }] : [],
    }));
    expect((await registerOwner()).status).toBe(500);
    expect(database.transactionQuery).toHaveBeenLastCalledWith("ROLLBACK");
    expect(database.transactionQuery.mock.calls.some((call) => String(call[0]).includes("auth_create_session"))).toBe(false);
  });
});
