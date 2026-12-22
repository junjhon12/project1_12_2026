import type { RequestHandler } from "express";
import type { ApiErrorDetail } from "@provisions/shared";
import type { ZodIssue, ZodType, ZodTypeDef } from "zod";
import { Errors } from "../lib/errors.js";

export interface RequestSchemas<
  TBody = unknown,
  TQuery = unknown,
  TParams = unknown,
> {
  body?: ZodType<TBody, ZodTypeDef, unknown>;
  query?: ZodType<TQuery, ZodTypeDef, unknown>;
  params?: ZodType<TParams, ZodTypeDef, unknown>;
}

function formatIssues(
  source: "body" | "query" | "params",
  issues: ZodIssue[]
): ApiErrorDetail[] {
  return issues.map((issue) => {
    const fieldPath = issue.path.join(".");
    return {
      path: fieldPath ? `${source}.${fieldPath}` : source,
      message: issue.message,
    };
  });
}

export function validate<
  TBody = unknown,
  TQuery = unknown,
  TParams = unknown,
>(schemas: RequestSchemas<TBody, TQuery, TParams>): RequestHandler {
  return (req, res, next) => {
    const details: ApiErrorDetail[] = [];

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        details.push(...formatIssues("body", result.error.issues));
      } else {
        req.body = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        details.push(...formatIssues("query", result.error.issues));
      } else {
        res.locals.validatedQuery = result.data;
      }
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        details.push(...formatIssues("params", result.error.issues));
      } else {
        res.locals.validatedParams = result.data;
      }
    }

    if (details.length > 0) {
      next(Errors.validation("Request validation failed", details));
      return;
    }

    next();
  };
}