import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { AppError } from "../lib/errors.js";
import { requireRole, requireTenantScope } from "./auth.js";

function createMockRes(): Response {
  const locals: Record<string, unknown> = {};
  return { locals } as unknown as Response;
}

function createNextSpy() {
  const spy = vi.fn<(err?: unknown) => void>();
  return {
    next: spy as unknown as NextFunction,
    spy,
  };
}

function getAppError(err: unknown): AppError {
  expect(err).toBeInstanceOf(AppError);
  if (!(err instanceof AppError)) {
    throw new Error("Expected AppError instance");
  }
  return err;
}

describe("RBAC and tenant scope middleware", () => {
  it("rejects unauthenticated requests with 401", () => {
    const middleware = requireRole("ADMIN");
    const req = {} as Request;
    const res = createMockRes();
    const { next, spy } = createNextSpy();

    middleware(req, res, next);

    const err = getAppError(spy.mock.calls[0]?.[0]);
    expect(err.statusCode).toBe(401);
  });

  it("blocks MEMBER from ADMIN-only routes with 403", () => {
    const middleware = requireRole("ADMIN");
    const req = {
      auth: {
        userId: "u_1",
        email: "member@example.com",
        role: "MEMBER",
        vendorId: "v_johto",
        isDemo: true,
      },
    } as Request;
    const res = createMockRes();
    const { next, spy } = createNextSpy();

    middleware(req, res, next);

    const err = getAppError(spy.mock.calls[0]?.[0]);
    expect(err.statusCode).toBe(403);
  });

  it("blocks cross-vendor param access with 403 and sets tenantVendorId on match", () => {
    const reqMismatch = {
      auth: {
        userId: "u_1",
        email: "admin@example.com",
        role: "ADMIN",
        vendorId: "v_johto",
        isDemo: true,
      },
      params: { vendorId: "v_paldea" },
    } as unknown as Request;
    const resMismatch = createMockRes();
    const mismatchSpy = createNextSpy();

    requireTenantScope(reqMismatch, resMismatch, mismatchSpy.next);
    const err = getAppError(mismatchSpy.spy.mock.calls[0]?.[0]);
    expect(err.statusCode).toBe(403);

    const reqMatch = {
      auth: {
        userId: "u_1",
        email: "admin@example.com",
        role: "ADMIN",
        vendorId: "v_johto",
        isDemo: true,
      },
      params: { vendorId: "v_johto" },
    } as unknown as Request;
    const resMatch = createMockRes();
    const matchSpy = createNextSpy();

    requireTenantScope(reqMatch, resMatch, matchSpy.next);
    expect(matchSpy.spy).toHaveBeenCalledWith();
    expect(resMatch.locals.tenantVendorId).toBe("v_johto");
  });
});