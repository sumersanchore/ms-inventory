import { describe, expect, it } from "vitest";
import { EnvValidationError, parseMigrationEnv, parseServerEnv } from "./env";

const validServerEnv = {
  NODE_ENV: "development",
  PORT: "3000",
  HOSTNAME: "127.0.0.1",
  APP_ORIGIN: "http://localhost:3000",
  DATABASE_URL: "postgresql://inv_app:local_pass@127.0.0.1:5432/ms_inventory_dev",
  SESSION_SECRET: "a-very-long-random-session-secret-32-chars",
  PGPOOL_MAX: "10",
  JOB_POLLER_ENABLED: "false",
};

describe("environment variable validation", () => {
  it("parses valid server environment configuration", () => {
    const parsed = parseServerEnv(validServerEnv);
    expect(parsed.PORT).toBe(3000);
    expect(parsed.PGPOOL_MAX).toBe(10);
    expect(parsed.JOB_POLLER_ENABLED).toBe(false);
    expect(parsed.PG_SSL_MODE).toBe("disable");
  });

  it("rejects missing DATABASE_URL or short SESSION_SECRET", () => {
    expect(() =>
      parseServerEnv({
        ...validServerEnv,
        DATABASE_URL: "",
        SESSION_SECRET: "too-short",
      }),
    ).toThrow(EnvValidationError);
  });

  it("rejects non-postgres database URLs", () => {
    expect(() =>
      parseServerEnv({
        ...validServerEnv,
        DATABASE_URL: "mysql://user:pass@localhost:3306/db",
      }),
    ).toThrow(EnvValidationError);
  });

  it("validates migration environment separately from runtime env", () => {
    const mig = parseMigrationEnv({
      NODE_ENV: "test",
      MIGRATION_DATABASE_URL: "postgresql://inv_migrator:pass@127.0.0.1:5432/ms_inventory_test",
    });
    expect(mig.NODE_ENV).toBe("test");
    expect(mig.PG_LOCK_TIMEOUT_MS).toBe(10000);
  });
});
