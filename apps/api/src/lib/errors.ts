import type { ApiErrorCode, ApiErrorDetail } from "@provisions/shared";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ApiErrorCode;
  public readonly details?: ApiErrorDetail[];

  constructor(
    statusCode: number,
    code: ApiErrorCode,
    message: string,
    details?: ApiErrorDetail[]
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const Errors = {
  validation(
    message = "Request validation failed",
    details?: ApiErrorDetail[]
  ) {
    return new AppError(400, "VALIDATION_ERROR", message, details);
  },
  unauthorized(message = "Authentication required") {
    return new AppError(401, "UNAUTHORIZED", message);
  },
  forbidden(message = "You do not have permission to perform this action") {
    return new AppError(403, "FORBIDDEN", message);
  },
  notFound(message = "Resource not found") {
    return new AppError(404, "NOT_FOUND", message);
  },
  conflict(message = "Resource conflict") {
    return new AppError(409, "CONFLICT", message);
  },
  rateLimited(message = "Too many requests, please try again later") {
    return new AppError(429, "RATE_LIMITED", message);
  },
} as const;