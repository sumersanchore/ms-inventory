import { z } from "zod";

export const uuidSchema = z.uuid();

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected ISO calendar date YYYY-MM-DD")
  .refine((value) => {
    const [y, m, d] = value.split("-").map(Number);
    if (!y || !m || !d) return false;
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, "Invalid calendar date");

export const bigintStringSchema = z
  .string()
  .regex(/^(0|[1-9]\d*)$/, "Expected non-negative integer string");

export function createDecimalStringSchema(options: {
  maxScale: number;
  allowNegative?: boolean;
  allowZero?: boolean;
}) {
  const { maxScale, allowNegative = false, allowZero = true } = options;
  const pattern =
    maxScale === 0
      ? allowNegative
        ? /^-?\d+$/
        : /^\d+$/
      : allowNegative
        ? new RegExp(`^-?\\d+(?:\\.\\d{1,${maxScale}})?$`)
        : new RegExp(`^\\d+(?:\\.\\d{1,${maxScale}})?$`);

  return z
    .string()
    .trim()
    .regex(pattern, `Expected decimal string with at most ${maxScale} decimal places`)
    .refine((value) => {
      if (!allowZero && /^0+(?:\.0+)?$/.test(value)) {
        return false;
      }
      return true;
    }, "Value must be greater than zero");
}

export const quantityStringSchema = createDecimalStringSchema({
  maxScale: 6,
  allowNegative: false,
  allowZero: false,
});

export const nonNegativeCostStringSchema = createDecimalStringSchema({
  maxScale: 6,
  allowNegative: false,
  allowZero: true,
});

export const moneyPaiseStringSchema = createDecimalStringSchema({
  maxScale: 2,
  allowNegative: false,
  allowZero: true,
});

export const nonEmptyTrimmedString = (maxLength = 500) =>
  z.string().trim().min(1, "Field cannot be empty").max(maxLength);

export const opaqueCursorSchema = z.string().trim().min(1).max(512);
export const idempotencyKeySchema = z.uuid();
export const ifMatchVersionSchema = bigintStringSchema;
