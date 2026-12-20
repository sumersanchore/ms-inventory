import { z } from "zod";

export const livenessDataSchema = z.strictObject({
  status: z.literal("ok"),
  service: z.literal("ms-inventory-web"),
  version: z.string(),
  timestamp: z.string(),
});

export type LivenessData = z.infer<typeof livenessDataSchema>;

export const readinessCheckSchema = z.strictObject({
  database: z.enum(["up", "down", "unconfigured"]),
  migrations: z.enum(["ready", "pending", "drift", "unknown"]),
  appliedCount: z.number().int().nonnegative().optional(),
  pendingCount: z.number().int().nonnegative().optional(),
});

export const readinessDataSchema = z.strictObject({
  status: z.enum(["ready", "not_ready"]),
  service: z.literal("ms-inventory-web"),
  version: z.string(),
  timestamp: z.string(),
  checks: readinessCheckSchema,
});

export type ReadinessData = z.infer<typeof readinessDataSchema>;
