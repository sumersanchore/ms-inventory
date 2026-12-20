import Decimal from "decimal.js";

// Configure Decimal with high working precision and PostgreSQL-compatible half-away-from-zero rounding.
export const InvDecimal = Decimal.clone({
  precision: 40,
  rounding: Decimal.ROUND_HALF_UP,
});

export type DecimalValue = InstanceType<typeof InvDecimal>;

export class DomainPrecisionError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "DomainPrecisionError";
    this.code = code;
  }
}

export function parseFiniteDecimal(raw: string | number): DecimalValue {
  if (typeof raw === "number" && !Number.isFinite(raw)) {
    throw new DomainPrecisionError("NON_FINITE_NUMBER", "Numeric value must be finite");
  }
  const normalized = typeof raw === "string" ? raw.trim() : String(raw);
  if (normalized.length === 0) {
    throw new DomainPrecisionError("EMPTY_NUMBER", "Numeric string cannot be empty");
  }
  let parsed: DecimalValue;
  try {
    parsed = new InvDecimal(normalized);
  } catch {
    throw new DomainPrecisionError("INVALID_DECIMAL", `Invalid decimal value: ${normalized}`);
  }
  if (!parsed.isFinite()) {
    throw new DomainPrecisionError("NON_FINITE_NUMBER", "Numeric value must be finite");
  }
  return parsed;
}

export function assertMaxScale(value: DecimalValue, maxScale: number, label = "value"): void {
  if (!Number.isInteger(maxScale) || maxScale < 0 || maxScale > 9) {
    throw new DomainPrecisionError("INVALID_SCALE", `Unsupported scale limit: ${maxScale}`);
  }
  if (value.decimalPlaces() > maxScale) {
    throw new DomainPrecisionError(
      "EXCESS_PRECISION",
      `${label} exceeds maximum ${maxScale} decimal places`,
    );
  }
}

export function roundQty6(value: DecimalValue): DecimalValue {
  return value.toDecimalPlaces(6, InvDecimal.ROUND_HALF_UP);
}

export function roundCost6(value: DecimalValue): DecimalValue {
  return value.toDecimalPlaces(6, InvDecimal.ROUND_HALF_UP);
}

export function roundMoneyPaise(value: DecimalValue): DecimalValue {
  return value.toDecimalPlaces(2, InvDecimal.ROUND_HALF_UP);
}

export function formatFixed(value: DecimalValue, places: number): string {
  return value.toFixed(places, InvDecimal.ROUND_HALF_UP);
}

export function validateUnitQuantity(
  rawQty: string,
  unitPlaces: number,
  options: { allowZero?: boolean } = {},
): DecimalValue {
  if (!Number.isInteger(unitPlaces) || unitPlaces < 0 || unitPlaces > 6) {
    throw new DomainPrecisionError("INVALID_UNIT_PLACES", "Unit places must be between 0 and 6");
  }
  const qty = parseFiniteDecimal(rawQty);
  if (options.allowZero ? qty.lt(0) : qty.lte(0)) {
    throw new DomainPrecisionError(
      "INVALID_QUANTITY",
      options.allowZero ? "Quantity cannot be negative" : "Quantity must be greater than zero",
    );
  }
  assertMaxScale(qty, unitPlaces, "Quantity");
  return qty;
}
