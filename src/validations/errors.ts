import { z } from "zod";

export const apiErrorCodeSchema = z.enum([
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "ID_REUSED",
  "PRECONDITION_FAILED",
  "PAYLOAD_TOO_LARGE",
  "RATE_LIMITED",
  "SERVICE_UNAVAILABLE",
  "INTERNAL_ERROR",
]);

export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>;

export const apiErrorDetailSchema = z.strictObject({
  path: z.string().optional(),
  message: z.string(),
  code: z.string().optional(),
});

export const apiErrorBodySchema = z.strictObject({
  code: apiErrorCodeSchema,
  message: z.string(),
  requestId: z.string(),
  details: z.array(apiErrorDetailSchema).optional(),
});

export const apiErrorResponseSchema = z.strictObject({
  ok: z.literal(false),
  error: apiErrorBodySchema,
});

export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;

export function createApiSuccessSchema<T extends z.ZodType>(dataSchema: T) {
  return z.strictObject({
    ok: z.literal(true),
    data: dataSchema,
    meta: z
      .strictObject({
        requestId: z.string(),
      })
      .optional(),
  });
}

export interface ApiSuccessResponse<T> {
  ok: true;
  data: T;
  meta?: {
    requestId: string;
  };
}
