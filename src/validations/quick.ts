import { z } from "zod";
import { isoDateSchema, nonNegativeCostStringSchema, quantityStringSchema, uuidSchema } from "./common";

export const quickStockDataSchema = z.strictObject({
  action: z.enum(["other_in", "consume"]).optional(),
  itemId: uuidSchema,
  locationId: uuidSchema.optional(),
  warehouseId: uuidSchema.optional(),
  qty: quantityStringSchema.max(25).optional(),
  quantity: quantityStringSchema.max(25).optional(),
  unitCost: nonNegativeCostStringSchema.max(25).optional(),
  price: nonNegativeCostStringSchema.max(25).optional(),
  reason: z.string().trim().min(2).max(300).optional(),
  purpose: z.string().trim().max(90).optional(),
  businessDate: isoDateSchema.optional(),
  commandId: uuidSchema.optional(),
});

export const quickStockRequestSchema = z.strictObject({
  id: uuidSchema,
  data: quickStockDataSchema.extend({ action: z.enum(["other_in", "consume"]), locationId: uuidSchema, qty: quantityStringSchema.max(25) }),
});
