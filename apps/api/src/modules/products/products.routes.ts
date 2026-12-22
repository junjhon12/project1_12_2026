import {
  CatalogQuerySchema,
  type CatalogQueryInput,
} from "@provisions/shared";
import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/asyncHandler.js";
import { sendSuccess } from "../../lib/response.js";
import { validate } from "../../middleware/validate.js";
import {
  getPublicProductById,
  listPublicProducts,
} from "./products.service.js";

const ProductIdParamSchema = z.object({
  productId: z.string().trim().min(1),
});

export const productsRouter = Router();

productsRouter.get(
  "/",
  validate({ query: CatalogQuerySchema }),
  asyncHandler(async (_req, res) => {
    const query = res.locals.validatedQuery as CatalogQueryInput;
    const { items, meta } = await listPublicProducts(query);
    sendSuccess(res, items, 200, meta);
  })
);

productsRouter.get(
  "/:productId",
  validate({ params: ProductIdParamSchema }),
  asyncHandler(async (_req, res) => {
    const { productId } = res.locals.validatedParams as z.infer<
      typeof ProductIdParamSchema
    >;
    const product = await getPublicProductById(productId);
    sendSuccess(res, product);
  })
);