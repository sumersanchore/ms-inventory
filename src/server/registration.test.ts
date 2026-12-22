import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as register } from "@/app/api/v1/auth/register/route";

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
const registerOwner = () => register(new NextRequest("https://ms-inv.vercel.app/api/v1/auth/register", {
  method: "POST",
  headers: { Origin: "https://ms-inv.vercel.app", "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Test Owner", email, password: "fixture-password", terms: true }),
}));

describe("direct account creation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("IDENTITY_RESEND_API_KEY", undefined);
    vi.stubEnv("IDENTITY_EMAIL_FROM", undefined);
    database.pool.query.mockResolvedValue({ rows: [{ attempts: 1 }] });
    database.transactionQuery.mockResolvedValue({ rows: [{ principal_id: "test-id", conflict: false, verified: true }] });
  });

  afterEach(() => vi.unstubAllEnvs());

  it("creates a verified owner session on Vercel without Resend", async () => {
    const response = await registerOwner();
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ emailVerified: true, verificationRequired: false, deliveryMode: "direct" });
    expect(response.headers.get("set-cookie")).toContain("ms_session=");
    expect(database.transactionQuery.mock.calls.map((call) => call[0])).toEqual([
      "BEGIN",
      "SELECT * FROM inv.auth_register_owner_direct($1, $2, $3, $4)",
      "SELECT inv.auth_create_session($1, $2, 14)",
      "COMMIT",
    ]);
  });

  it("does not grant a session for an existing email", async () => {
    database.transactionQuery.mockResolvedValue({ rows: [{ principal_id: null, conflict: true }] });
    const response = await registerOwner();
    expect(response.status).toBe(201);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(database.transactionQuery).toHaveBeenLastCalledWith("ROLLBACK");
  });

  it("rolls back when account creation fails", async () => {
    database.transactionQuery.mockImplementation(async (sql: string) => ({
      rows: sql.includes("auth_register_owner_direct") ? (() => { throw new Error("Database unavailable"); })() : [],
    }));
    expect((await registerOwner()).status).toBe(500);
    expect(database.transactionQuery).toHaveBeenLastCalledWith("ROLLBACK");
    expect(database.transactionQuery.mock.calls.some((call) => String(call[0]).includes("auth_create_session"))).toBe(false);
  });

  it("reports a missing registration function as a pending database migration", async () => {
    database.transactionQuery.mockImplementation(async (sql: string) => {
      if (sql.includes("auth_register_owner_direct")) throw Object.assign(new Error("function missing"), { code: "42883" });
      return { rows: [] };
    });
    const response = await registerOwner();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ code: "MIGRATION_REQUIRED" });
    expect(database.transactionQuery).toHaveBeenLastCalledWith("ROLLBACK");
  });
});
