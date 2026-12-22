import {
  CreateCheckoutSchema,
  UpdateFulfillmentStatusSchema,
  type CreateCheckoutInput,
  type UpdateFulfillmentStatusInput,
} from "@provisions/shared";
import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/asyncHandler.js";
import { Errors } from "../../lib/errors.js";
import { sendSuccess } from "../../lib/response.js";
import {
  getTenantVendorId,
  requireAuth,
  requireRole,
  requireTenantScope,
} from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import {
  createAtomicCheckout,
  listCustomerOrders,
  listVendorOrderItems,
  updateVendorOrderItemStatus,
} from "./orders.service.js";

const OrderItemIdParamSchema = z.object({
  itemId: z.string().trim().min(1),
});

export const ordersRouter = Router();

ordersRouter.post(
  "/checkout",
  requireAuth,
  validate({ body: CreateCheckoutSchema }),
  asyncHandler(async (req, res) => {
    if (!req.auth) {
      throw Errors.unauthorized();
    }
    const input = req.body as CreateCheckoutInput;
    const result = await createAtomicCheckout(req.auth.userId, input);
    sendSuccess(res, result, 201);
  })
);

ordersRouter.get(
  "/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.auth) {
      throw Errors.unauthorized();
    }
    const orders = await listCustomerOrders(req.auth.userId);
    sendSuccess(res, orders);
  })
);

ordersRouter.get(
  "/vendor/me/items",
  requireAuth,
  requireRole("ADMIN", "MEMBER"),
  requireTenantScope,
  asyncHandler(async (_req, res) => {
    const vendorId = getTenantVendorId(res);
    const items = await listVendorOrderItems(vendorId);
    sendSuccess(res, items);
  })
);

ordersRouter.patch(
  "/vendor/me/items/:itemId/status",
  requireAuth,
  requireRole("ADMIN", "MEMBER"),
  requireTenantScope,
  validate({
    params: OrderItemIdParamSchema,
    body: UpdateFulfillmentStatusSchema,
  }),
  asyncHandler(async (req, res) => {
    const vendorId = getTenantVendorId(res);
    const { itemId } = res.locals.validatedParams as z.infer<
      typeof OrderItemIdParamSchema
    >;
    const input = req.body as UpdateFulfillmentStatusInput;
    const updated = await updateVendorOrderItemStatus(
      vendorId,
      itemId,
      input.fulfillmentStatus
    );
    sendSuccess(res, updated);
  })
);