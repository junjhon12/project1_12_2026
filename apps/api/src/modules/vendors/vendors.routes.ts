import {
  CreatePerishableLotSchema,
  CreateProductSchema,
  UpdateLotStockSchema,
  UpdateProductSchema,
  UpdateVendorProfileSchema,
  type CreatePerishableLotInput,
  type CreateProductInput,
  type UpdateLotStockInput,
  type UpdateProductInput,
  type UpdateVendorProfileInput,
} from "@provisions/shared";
import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/asyncHandler.js";
import { sendSuccess } from "../../lib/response.js";
import {
  getTenantVendorId,
  requireAuth,
  requireRole,
  requireTenantScope,
} from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { getOrFetchPokemonMetadata } from "../products/pokeapi.service.js";
import {
  archiveVendorProduct,
  createVendorLot,
  createVendorProduct,
  listVendorLots,
  listVendorProducts,
  updateVendorLotStock,
  updateVendorProduct,
} from "../products/products.service.js";
import {
  getOwnVendorSummary,
  getPublicVendorBySlug,
  listOwnVendorStaff,
  listPublicVendors,
  updateOwnVendorProfile,
} from "./vendors.service.js";

const ProductIdParamSchema = z.object({
  productId: z.string().trim().min(1),
});

const LotIdParamSchema = z.object({
  lotId: z.string().trim().min(1),
});

const VendorSlugParamSchema = z.object({
  slug: z.string().trim().min(1),
});

const PokemonIdParamSchema = z.object({
  pokemonId: z.coerce.number().int().min(1).max(1025),
});

export const vendorsRouter = Router();

// --- Public Vendor Discovery ---

vendorsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const vendors = await listPublicVendors();
    sendSuccess(res, vendors);
  })
);

// --- Tenant-Scoped Vendor Dashboard (/me/* MUST stay above /:slug) ---

vendorsRouter.get(
  "/me",
  requireAuth,
  requireRole("ADMIN", "MEMBER"),
  requireTenantScope,
  asyncHandler(async (_req, res) => {
    const vendorId = getTenantVendorId(res);
    const summary = await getOwnVendorSummary(vendorId);
    sendSuccess(res, summary);
  })
);

vendorsRouter.patch(
  "/me",
  requireAuth,
  requireRole("ADMIN"),
  requireTenantScope,
  validate({ body: UpdateVendorProfileSchema }),
  asyncHandler(async (req, res) => {
    const vendorId = getTenantVendorId(res);
    const input = req.body as UpdateVendorProfileInput;
    const updated = await updateOwnVendorProfile(vendorId, input);
    sendSuccess(res, updated);
  })
);

vendorsRouter.get(
  "/me/staff",
  requireAuth,
  requireRole("ADMIN"),
  requireTenantScope,
  asyncHandler(async (_req, res) => {
    const vendorId = getTenantVendorId(res);
    const staff = await listOwnVendorStaff(vendorId);
    sendSuccess(res, staff);
  })
);

vendorsRouter.get(
  "/me/pokemon/:pokemonId",
  requireAuth,
  requireRole("ADMIN", "MEMBER"),
  requireTenantScope,
  validate({ params: PokemonIdParamSchema }),
  asyncHandler(async (_req, res) => {
    const { pokemonId } = res.locals.validatedParams as z.infer<
      typeof PokemonIdParamSchema
    >;
    const metadata = await getOrFetchPokemonMetadata(pokemonId);
    sendSuccess(res, {
      ...metadata,
      fetchedAt: metadata.fetchedAt.toISOString(),
    });
  })
);

vendorsRouter.get(
  "/me/products",
  requireAuth,
  requireRole("ADMIN", "MEMBER"),
  requireTenantScope,
  asyncHandler(async (_req, res) => {
    const vendorId = getTenantVendorId(res);
    const products = await listVendorProducts(vendorId);
    sendSuccess(res, products);
  })
);

vendorsRouter.post(
  "/me/products",
  requireAuth,
  requireRole("ADMIN"),
  requireTenantScope,
  validate({ body: CreateProductSchema }),
  asyncHandler(async (req, res) => {
    const vendorId = getTenantVendorId(res);
    const input = req.body as CreateProductInput;
    const created = await createVendorProduct(vendorId, input);
    sendSuccess(res, created, 201);
  })
);

vendorsRouter.patch(
  "/me/products/:productId",
  requireAuth,
  requireRole("ADMIN"),
  requireTenantScope,
  validate({ params: ProductIdParamSchema, body: UpdateProductSchema }),
  asyncHandler(async (req, res) => {
    const vendorId = getTenantVendorId(res);
    const { productId } = res.locals.validatedParams as z.infer<
      typeof ProductIdParamSchema
    >;
    const input = req.body as UpdateProductInput;
    const updated = await updateVendorProduct(vendorId, productId, input);
    sendSuccess(res, updated);
  })
);

vendorsRouter.delete(
  "/me/products/:productId",
  requireAuth,
  requireRole("ADMIN"),
  requireTenantScope,
  validate({ params: ProductIdParamSchema }),
  asyncHandler(async (_req, res) => {
    const vendorId = getTenantVendorId(res);
    const { productId } = res.locals.validatedParams as z.infer<
      typeof ProductIdParamSchema
    >;
    const archived = await archiveVendorProduct(vendorId, productId);
    sendSuccess(res, archived);
  })
);

vendorsRouter.get(
  "/me/lots",
  requireAuth,
  requireRole("ADMIN", "MEMBER"),
  requireTenantScope,
  asyncHandler(async (_req, res) => {
    const vendorId = getTenantVendorId(res);
    const lots = await listVendorLots(vendorId);
    sendSuccess(res, lots);
  })
);

vendorsRouter.post(
  "/me/lots",
  requireAuth,
  requireRole("ADMIN", "MEMBER"),
  requireTenantScope,
  validate({ body: CreatePerishableLotSchema }),
  asyncHandler(async (req, res) => {
    const vendorId = getTenantVendorId(res);
    const input = req.body as CreatePerishableLotInput;
    const created = await createVendorLot(vendorId, input);
    sendSuccess(res, created, 201);
  })
);

vendorsRouter.patch(
  "/me/lots/:lotId/stock",
  requireAuth,
  requireRole("ADMIN", "MEMBER"),
  requireTenantScope,
  validate({ params: LotIdParamSchema, body: UpdateLotStockSchema }),
  asyncHandler(async (req, res) => {
    const vendorId = getTenantVendorId(res);
    const { lotId } = res.locals.validatedParams as z.infer<
      typeof LotIdParamSchema
    >;
    const input = req.body as UpdateLotStockInput;
    const updated = await updateVendorLotStock(vendorId, lotId, input);
    sendSuccess(res, updated);
  })
);

// --- Public Vendor Storefront ---

vendorsRouter.get(
  "/:slug",
  validate({ params: VendorSlugParamSchema }),
  asyncHandler(async (_req, res) => {
    const { slug } = res.locals.validatedParams as z.infer<
      typeof VendorSlugParamSchema
    >;
    const vendor = await getPublicVendorBySlug(slug);
    sendSuccess(res, vendor);
  })
);