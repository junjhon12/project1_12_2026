import { z } from "zod";
import {
  FulfillmentStatusSchema,
  ProductCategorySchema,
  RoleSchema,
  SourcingTypeSchema,
} from "./enums.js";

// --- Auth ---

export const RegisterSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(2).max(100),
  role: z.enum(["CUSTOMER", "ADMIN"]).default("CUSTOMER"),
  vendorName: z.string().trim().min(2).max(100).optional(),
  vendorRegion: z.string().trim().min(2).max(60).optional(),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const DemoLoginSchema = z.object({
  role: RoleSchema.default("CUSTOMER"),
});
export type DemoLoginInput = z.infer<typeof DemoLoginSchema>;

// --- Products & Perishable Lots ---

export const CreateProductSchema = z.object({
  pokemonId: z.number().int().min(1).max(1025),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(1000),
  category: ProductCategorySchema,
  sourcingType: SourcingTypeSchema,
  priceCents: z.number().int().min(50).max(1_000_000),
  unitLabel: z.string().trim().min(1).max(40), // e.g., "per 250g", "per 500ml bottle"
});
export type CreateProductInput = z.infer<typeof CreateProductSchema>;

export const UpdateProductSchema = CreateProductSchema.partial().extend({
  isActive: z.boolean().optional(),
});
export type UpdateProductInput = z.infer<typeof UpdateProductSchema>;

export const CreatePerishableLotSchema = z
  .object({
    productId: z.string().min(1),
    lotCode: z.string().trim().min(3).max(40),
    stock: z.number().int().min(1).max(100_000),
    harvestedAt: z.string().datetime(),
    expiresAt: z.string().datetime(),
  })
  .refine((data) => new Date(data.expiresAt) > new Date(data.harvestedAt), {
    message: "expiresAt must be later than harvestedAt",
    path: ["expiresAt"],
  });
export type CreatePerishableLotInput = z.infer<typeof CreatePerishableLotSchema>;

export const UpdateLotStockSchema = z.object({
  stock: z.number().int().min(0).max(100_000),
});
export type UpdateLotStockInput = z.infer<typeof UpdateLotStockSchema>;

// --- Catalog Multi-Facet Query ---

export const CatalogQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: ProductCategorySchema.optional(),
  sourcingType: SourcingTypeSchema.optional(),
  vendorSlug: z.string().trim().max(100).optional(),
  minPriceCents: z.coerce.number().int().min(0).optional(),
  maxPriceCents: z.coerce.number().int().min(0).optional(),
  sort: z
    .enum(["newest", "price_asc", "price_desc", "expiring_soon"])
    .default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});
export type CatalogQueryInput = z.infer<typeof CatalogQuerySchema>;

// --- Orders & Checkout ---

export const CheckoutItemSchema = z.object({
  lotId: z.string().min(1),
  quantity: z.number().int().min(1).max(99),
});
export type CheckoutItemInput = z.infer<typeof CheckoutItemSchema>;

export const CreateCheckoutSchema = z.object({
  items: z.array(CheckoutItemSchema).min(1).max(50),
});
export type CreateCheckoutInput = z.infer<typeof CreateCheckoutSchema>;

export const UpdateFulfillmentStatusSchema = z.object({
  fulfillmentStatus: FulfillmentStatusSchema,
});
export type UpdateFulfillmentStatusInput = z.infer<
  typeof UpdateFulfillmentStatusSchema
>;

// --- Vendors ---

export const UpdateVendorProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    region: z.string().trim().min(2).max(60).optional(),
    description: z.string().trim().min(10).max(500).optional(),
    logoUrl: z.string().trim().url().nullable().optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: "Provide at least one field to update",
  });
export type UpdateVendorProfileInput = z.infer<
  typeof UpdateVendorProfileSchema
>;