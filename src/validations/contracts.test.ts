import { describe, expect, it } from "vitest";
import {
  bigintStringSchema,
  isoDateSchema,
  moneyPaiseStringSchema,
  quantityStringSchema,
  syncPushRequestSchema,
  validateWithSchema,
} from "./index";

describe("contracts validation infrastructure", () => {
  it("accepts valid wire quantities, paise amounts, dates, and bigint strings", () => {
    expect(quantityStringSchema.safeParse("14.800000").success).toBe(true);
    expect(moneyPaiseStringSchema.safeParse("88800.00").success).toBe(true);
    expect(isoDateSchema.safeParse("2026-04-15").success).toBe(true);
    expect(bigintStringSchema.safeParse("9007199254740993123").success).toBe(true);
  });

  it("rejects invalid calendar dates, excess scale, and zero quantities", () => {
    expect(isoDateSchema.safeParse("2026-02-30").success).toBe(false);
    expect(quantityStringSchema.safeParse("0").success).toBe(false);
    expect(quantityStringSchema.safeParse("1.1234567").success).toBe(false);
    expect(moneyPaiseStringSchema.safeParse("10.123").success).toBe(false);
    expect(bigintStringSchema.safeParse("-1").success).toBe(false);
  });

  it("rejects unknown fields on strict sync push envelopes", () => {
    const validPayload = {
      deviceId: "5bbbdc03-2cdf-4b4b-809e-66a609537110",
      generation: "ad980d21-f3bc-493a-9c64-082cf1234653",
      commands: [
        {
          id: "1515efd7-cb6f-4177-819f-bba280d4a41a",
          type: "quick.v1",
          dependsOn: [],
          data: { action: "consume" },
        },
      ],
      unexpectedField: "should-fail",
    };

    const result = validateWithSchema(syncPushRequestSchema, validPayload);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((i) => i.code === "unrecognized_keys")).toBe(true);
    }
  });
});
