import { z } from "zod";

export const RoleSchema = z.enum(["ADMIN", "MEMBER", "CUSTOMER"]);
export type Role = z.infer<typeof RoleSchema>;

export const ProductCategorySchema = z.enum([
  "MEAT",
  "DAIRY",
  "OIL",
  "SEAFOOD",
  "BYPRODUCT",
]);
export type ProductCategory = z.infer<typeof ProductCategorySchema>;

export const SourcingTypeSchema = z.enum([
  "REGENERATIVE",
  "FARM_COLLECTED",
  "RARE_CUT",
]);
export type SourcingType = z.infer<typeof SourcingTypeSchema>;

export const OrderStatusSchema = z.enum([
  "PENDING",
  "PAID",
  "FULFILLED",
  "CANCELLED",
  "REFUNDED",
]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

export const FulfillmentStatusSchema = z.enum([
  "PENDING",
  "PACKED",
  "SHIPPED",
  "CANCELLED",
]);
export type FulfillmentStatus = z.infer<typeof FulfillmentStatusSchema>;

export const ApiErrorCodeSchema = z.enum([
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;
