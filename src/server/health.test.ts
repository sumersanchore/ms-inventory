import { afterEach, describe, expect, it } from "vitest";
import { GET as healthGet } from "../app/api/v1/health/route";
import { GET as readyGet } from "../app/api/v1/ready/route";

describe("health and readiness routes", () => {
  const originalDbUrl = process.env.DATABASE_URL;
  const originalSessionSecret = process.env.SESSION_SECRET;

  afterEach(() => {
    process.env.DATABASE_URL = originalDbUrl;
    process.env.SESSION_SECRET = originalSessionSecret;
  });

  it("returns 200 on liveness health endpoint without database", async () => {
    delete process.env.DATABASE_URL;
    const response = await healthGet();
    expect(response.status).toBe(200);
    const body = (await response.json()) as { status: string };
    expect(body.status).toBe("ok");
  });

  it("returns 503 on readiness endpoint when database environment is unconfigured", async () => {
    delete process.env.DATABASE_URL;
    delete process.env.SESSION_SECRET;
    const response = await readyGet();
    expect(response.status).toBe(503);
    const body = (await response.json()) as { status: string; database: string };
    expect(body.status).toBe("unavailable");
    expect(body.database).toBe("unconfigured");
  });
});
