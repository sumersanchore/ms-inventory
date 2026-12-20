import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  formatZodIssues,
  type ApiErrorCode,
  type ApiErrorResponse,
  type ApiSuccessResponse,
} from "@/validations";
import { AppError, ValidationAppError } from "./errors";
import { createLogger, type Logger } from "./logger";

const defaultLogger = createLogger(
  (process.env.LOG_LEVEL as "debug" | "info" | "warn" | "error" | undefined) ?? "info",
);

const API_SECURITY_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

export function getRequestId(request: Request): string {
  const incoming = request.headers.get("x-request-id")?.trim();
  if (incoming && /^[a-zA-Z0-9_-]{8,64}$/.test(incoming)) {
    return incoming;
  }
  return randomUUID();
}

export function jsonSuccess<T>(
  data: T,
  options: { status?: number; requestId: string },
): Response {
  const body: ApiSuccessResponse<T> = {
    ok: true,
    data,
    meta: { requestId: options.requestId },
  };
  return Response.json(body, {
    status: options.status ?? 200,
    headers: {
      ...API_SECURITY_HEADERS,
      "X-Request-Id": options.requestId,
    },
  });
}

export function jsonError(options: {
  status: number;
  code: ApiErrorCode;
  message: string;
  requestId: string;
  details?: { path?: string; message: string; code?: string }[];
}): Response {
  const body: ApiErrorResponse = {
    ok: false,
    error: {
      code: options.code,
      message: options.message,
      requestId: options.requestId,
      ...(options.details ? { details: options.details } : {}),
    },
  };
  return Response.json(body, {
    status: options.status,
    headers: {
      ...API_SECURITY_HEADERS,
      "X-Request-Id": options.requestId,
    },
  });
}

export async function parseJsonBody<T extends z.ZodType>(
  request: Request,
  schema: T,
  maxBytes = 256 * 1024,
): Promise<z.infer<T>> {
  const rawText = await request.text();
  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    throw new AppError(413, "PAYLOAD_TOO_LARGE", `Request body exceeds ${maxBytes} bytes`);
  }

  let json: unknown;
  try {
    json = JSON.parse(rawText);
  } catch {
    throw new ValidationAppError("Malformed JSON payload");
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new ValidationAppError("Request validation failed", formatZodIssues(parsed.error));
  }
  return parsed.data;
}

export function handleRouteError(
  error: unknown,
  requestId: string,
  logger: Logger = defaultLogger,
): Response {
  if (error instanceof AppError) {
    if (error.status >= 500) {
      logger.error("api.error", { requestId, code: error.code, status: error.status, error });
    } else {
      logger.warn("api.rejected", { requestId, code: error.code, status: error.status });
    }
    return jsonError({
      status: error.status,
      code: error.code,
      message: error.message,
      requestId,
      ...(error.details ? { details: error.details } : {}),
    });
  }

  if (error instanceof z.ZodError) {
    return jsonError({
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Request validation failed",
      requestId,
      details: formatZodIssues(error),
    });
  }

  logger.error("api.unhandled_error", { requestId, error });
  return jsonError({
    status: 500,
    code: "INTERNAL_ERROR",
    message: "An unexpected internal error occurred",
    requestId,
  });
}
