import { Prisma } from "@prisma/client";
import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";
import { sendError } from "../lib/response.js";

function isJsonSyntaxError(err: unknown): boolean {
  return (
    err instanceof SyntaxError &&
    "status" in err &&
    err.status === 400 &&
    "body" in err
  );
}

export const notFoundHandler: RequestHandler = (req, res) => {
  sendError(res, 404, "NOT_FOUND", `Route not found: ${req.method} ${req.path}`);
};

export const errorHandler: ErrorRequestHandler = (
  err: unknown,
  req,
  res,
  next
) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
    sendError(res, 400, "VALIDATION_ERROR", "Request validation failed", details);
    return;
  }

  if (isJsonSyntaxError(err)) {
    sendError(res, 400, "VALIDATION_ERROR", "Malformed JSON request body");
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const rawTarget = err.meta?.target;
      const target = Array.isArray(rawTarget)
        ? rawTarget
            .filter((item): item is string => typeof item === "string")
            .join(", ")
        : undefined;
      sendError(
        res,
        409,
        "CONFLICT",
        target
          ? `A record with this ${target} already exists`
          : "A record with this value already exists"
      );
      return;
    }

    if (err.code === "P2025") {
      sendError(res, 404, "NOT_FOUND", "Requested record was not found");
      return;
    }

    if (err.code === "P2003") {
      sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Referenced record does not exist"
      );
      return;
    }
  }

  logger.error(
  {
    err,
    requestId: res.locals.requestId,
    method: req.method,
    path: req.originalUrl,
  },
  "Unhandled request error"
);
  sendError(res, 500, "INTERNAL_ERROR", "An unexpected error occurred");
};