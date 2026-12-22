import { randomUUID } from "node:crypto";
import { expect, type APIRequestContext } from "@playwright/test";
export async function provision(api: APIRequestContext, name: string) {
  const login = { email: `${randomUUID()}@example.test`, password: "Fixture-password-2026" };
  const register = await api.post("/api/v1/auth/register", {
    data: { ...login, name, terms: true },
  });
  expect(register.status()).toBe(201);
  const { verificationCodePreview, emailVerified } = await register.json();
  const setup = {
    setupId: randomUUID(),
    legalName: name,
    stateCode: "MH",
    address: "Fixture Industrial Estate",
    pinCode: "411001",
    taxStatus: "unregistered",
  };
  if (!emailVerified) {
    expect((await api.post("/api/v1/onboarding/company", { data: setup })).status()).toBe(403);
    expect((await api.post("/api/v1/auth/verify", { data: { code: verificationCodePreview } })).ok()).toBe(true);
  }
  const result = await api.post("/api/v1/onboarding/company", { data: setup });
  expect(result.status(), await result.text()).toBe(201);
  const { companyId, warehouseId } = await result.json();
  expect(
    await (await api.post("/api/v1/onboarding/company", { data: setup })).json(),
  ).toMatchObject({
    companyId,
    warehouseId,
    replayed: true,
  });
  return { login, companyId, warehouseId };
}
