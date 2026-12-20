import { describe, expect, it } from "vitest";
import {
  DomainPrecisionError,
  compareRevisions,
  computeIssueValuation,
  computeReceiptValuation,
  getFiscalStartYear,
  roundMoneyPaise,
  parseFiniteDecimal,
  validateUnitQuantity,
} from "./index";

describe("domain precision and valuation primitives", () => {
  it("enforces unit precision and rejects non-finite or excessive scale values", () => {
    expect(validateUnitQuantity("14.800", 3).toString()).toBe("14.8");
    expect(() => validateUnitQuantity("14.8005", 3)).toThrow(DomainPrecisionError);
    expect(() => parseFiniteDecimal("Infinity")).toThrow(DomainPrecisionError);
    expect(() => parseFiniteDecimal("NaN")).toThrow(DomainPrecisionError);
  });

  it("computes moving weighted average and exact final-unit residual", () => {
    const step1 = computeReceiptValuation({ owned: "0", carrying: "0" }, "1480", "60");
    expect(step1.signedValue).toBe("88800.000000");
    expect(step1.unitAverageAfter).toBe("60.000000");

    const step2 = computeReceiptValuation(
      { owned: "10", carrying: "100.000000" },
      "5",
      "13.333333",
    );
    expect(step2.nextOwned).toBe("15.000000");
    expect(step2.nextCarrying).toBe("166.666665");

    // Partial issue rounds to 6 decimal places
    const partialIssue = computeIssueValuation(
      { owned: "3", carrying: "100.000000" },
      "1",
    );
    expect(partialIssue.signedValue).toBe("-33.333333");
    expect(partialIssue.nextCarrying).toBe("66.666667");

    // Final issue removes exact residual to leave zero carrying value
    const finalIssue = computeIssueValuation(
      { owned: partialIssue.nextOwned, carrying: partialIssue.nextCarrying },
      "2",
    );
    expect(finalIssue.signedValue).toBe("-66.666667");
    expect(finalIssue.nextOwned).toBe("0.000000");
    expect(finalIssue.nextCarrying).toBe("0.000000");
  });

  it("rounds money totals to paise (2 decimal places)", () => {
    expect(roundMoneyPaise(parseFiniteDecimal("10.005")).toFixed(2)).toBe("10.01");
  });

  it("computes India April-March fiscal start year accurately", () => {
    expect(getFiscalStartYear("2026-03-31")).toBe(2025);
    expect(getFiscalStartYear("2026-04-01")).toBe(2026);
  });

  it("compares bigint wire revisions without IEEE-754 precision loss", () => {
    expect(compareRevisions("9007199254740993", "9007199254740994")).toBe(-1);
    expect(compareRevisions("100", "100")).toBe(0);
    expect(compareRevisions("200", "99")).toBe(1);
  });
});
