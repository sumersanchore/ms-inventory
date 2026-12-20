import type { ApiErrorCode } from "@/validations";

export interface ErrorDetail {
  path?: string;
  message: string;
  code?: string;
}

export class AppError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;
  public readonly details: ErrorDetail[] | undefined;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    details?: ErrorDetail[],
  ) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class ValidationAppError extends AppError {
  constructor(message = "Validation failed", details?: ErrorDetail[]) {
    super(422, "VALIDATION_ERROR", message, details);
    this.name = "ValidationAppError";
  }
}

export class UnauthorizedAppError extends AppError {
  constructor(message = "Authentication required") {
    super(401, "UNAUTHORIZED", message);
    this.name = "UnauthorizedAppError";
  }
}

export class ForbiddenAppError extends AppError {
  constructor(message = "Access denied") {
    super(403, "FORBIDDEN", message);
    this.name = "ForbiddenAppError";
  }
}

export class ConflictAppError extends AppError {
  constructor(message = "Conflict", code: "CONFLICT" | "ID_REUSED" = "CONFLICT") {
    super(409, code, message);
    this.name = "ConflictAppError";
  }
}

export class ServiceUnavailableAppError extends AppError {
  constructor(message = "Service unavailable", details?: ErrorDetail[]) {
    super(503, "SERVICE_UNAVAILABLE", message, details);
    this.name = "ServiceUnavailableAppError";
  }
}
