import type { Role } from "@provisions/shared";
import type { Request, RequestHandler, Response } from "express";
import { Errors } from "../lib/errors.js";
import { verifyAccessToken } from "../modules/auth/jwt.js";

export const AUTH_COOKIE_NAME = "access_token";

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken.length > 0) {
      return bearerToken;
    }
  }

  const cookies: unknown = req.cookies;
  if (
    typeof cookies === "object" &&
    cookies !== null &&
    AUTH_COOKIE_NAME in cookies
  ) {
    const rawCookie = (cookies as Record<string, unknown>)[AUTH_COOKIE_NAME];
    if (typeof rawCookie === "string" && rawCookie.length > 0) {
      return rawCookie;
    }
  }

  return null;
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = extractToken(req);
  if (!token) {
    next(Errors.unauthorized("Authentication required"));
    return;
  }

  try {
    req.auth = verifyAccessToken(token);
    next();
  } catch (err: unknown) {
    next(err);
  }
};

export function requireRole(...allowedRoles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      next(Errors.unauthorized("Authentication required"));
      return;
    }

    if (!allowedRoles.includes(req.auth.role)) {
      next(Errors.forbidden("Insufficient role permissions"));
      return;
    }

    next();
  };
}

export const requireTenantScope: RequestHandler = (req, res, next) => {
  if (!req.auth) {
    next(Errors.unauthorized("Authentication required"));
    return;
  }

  if (!req.auth.vendorId) {
    next(Errors.forbidden("Vendor tenant membership is required"));
    return;
  }

  const paramVendorId = req.params.vendorId;
  if (
    typeof paramVendorId === "string" &&
    paramVendorId !== req.auth.vendorId
  ) {
    next(Errors.forbidden("Cross-vendor access is not permitted"));
    return;
  }

  res.locals.tenantVendorId = req.auth.vendorId;
  next();
};

export function getTenantVendorId(res: Response): string {
  const vendorId = res.locals.tenantVendorId;
  if (!vendorId) {
    throw Errors.forbidden("Vendor tenant scope is missing");
  }
  return vendorId;
}