import { z } from "zod";
import { bigintStringSchema, uuidSchema } from "./common";

export const syncBatchLimits = {
  maxCommandsPerBatch: 25,
  maxPayloadBytes: 256 * 1024,
  maxLinesPerCommand: 100,
} as const;

export const syncCommandEnvelopeBaseSchema = z.strictObject({
  id: uuidSchema,
  type: z.string().regex(/^[a-z0-9_]+(?:\.[a-z0-9_]+)*\.v\d+$/, "Invalid versioned command type"),
  dependsOn: z.array(uuidSchema).max(50),
  capturedAt: z.iso.datetime({ offset: true }).optional(),
  data: z.record(z.string(), z.unknown()),
});

export type SyncCommandEnvelope = z.infer<typeof syncCommandEnvelopeBaseSchema>;

export const syncPushRequestSchema = z.strictObject({
  deviceId: uuidSchema,
  generation: uuidSchema,
  commands: z
    .array(syncCommandEnvelopeBaseSchema)
    .min(1, "At least one command is required")
    .max(syncBatchLimits.maxCommandsPerBatch),
});

export type SyncPushRequest = z.infer<typeof syncPushRequestSchema>;

export const syncCommandOutcomeSchema = z.enum(["applied", "conflict", "rejected"]);
export type SyncCommandOutcome = z.infer<typeof syncCommandOutcomeSchema>;

export const syncCommandResultSchema = z.strictObject({
  id: uuidSchema,
  status: syncCommandOutcomeSchema,
  code: z.string().optional(),
  message: z.string().optional(),
  documentId: uuidSchema.optional(),
  number: z.string().optional(),
  rev: bigintStringSchema.optional(),
  details: z.record(z.string(), z.unknown()).optional(),
});

export type SyncCommandResult = z.infer<typeof syncCommandResultSchema>;

export const syncPushResponseSchema = z.strictObject({
  results: z.array(syncCommandResultSchema),
});

export type SyncPushResponse = z.infer<typeof syncPushResponseSchema>;
