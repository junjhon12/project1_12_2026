import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

const REQUEST_ID_HEADER = "x-request-id";
const MAX_REQUEST_ID_LENGTH = 128;

function sanitizeRequestId(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") {
    return randomUUID();
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_REQUEST_ID_LENGTH) {
    return randomUUID();
  }
  // Allow safe token characters only to prevent log injection
  if (!/^[A-Za-z0-9._:-]+$/.test(trimmed)) {
    return randomUUID();
  }
  return trimmed;
}

export function attachRequestId(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const requestId = sanitizeRequestId(req.headers[REQUEST_ID_HEADER]);
  req.headers[REQUEST_ID_HEADER] = requestId;
  res.locals.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}