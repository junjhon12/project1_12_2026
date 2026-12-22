import {
  FulfillmentStatus as PrismaFulfillmentStatus,
  OrderStatus as PrismaOrderStatus,
  type Prisma,
} from "@prisma/client";
import type {
  CreateCheckoutInput,
  FulfillmentStatus,
  OrderStatus,
} from "@provisions/shared";
import Stripe from "stripe";
import { env } from "../../config/env.js";
import { Errors } from "../../lib/errors.js";
import { logger } from "../../lib/logger.js";
import { prisma } from "../../lib/prisma.js";

const FULFILLMENT_MAP: Record<FulfillmentStatus, PrismaFulfillmentStatus> = {
  PENDING: PrismaFulfillmentStatus.PENDING,
  PACKED: PrismaFulfillmentStatus.PACKED,
  SHIPPED: PrismaFulfillmentStatus.SHIPPED,
  CANCELLED: PrismaFulfillmentStatus.CANCELLED,
};

export interface OrderItemSummaryDto {
  id: string;
  orderId: string;
  vendorId: string;
  vendorName: string;
  vendorSlug: string;
  productId: string;
  productName: string;
  unitLabel: string;
  lotId: string;
  lotCode: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  fulfillmentStatus: FulfillmentStatus;
}

export interface OrderDto {
  id: string;
  customerId: string;
  status: OrderStatus;
  totalCents: number;
  stripeSessionId: string | null;
  createdAt: string;
  items: OrderItemSummaryDto[];
}

export interface CheckoutSessionResultDto {
  order: OrderDto;
  checkoutUrl: string | null;
  stripeConfigured: boolean;
}

export interface VendorOrderItemDto extends OrderItemSummaryDto {
  orderStatus: OrderStatus;
  customerName: string;
  createdAt: string;
}

function getStripeClient(): Stripe | null {
  if (!env.STRIPE_SECRET_KEY) {
    return null;
  }
  return new Stripe(env.STRIPE_SECRET_KEY);
}

const ORDER_INCLUDE = {
  items: {
    orderBy: { createdAt: "asc" as const },
    include: {
      vendor: { select: { name: true, slug: true } },
      product: { select: { name: true, unitLabel: true } },
      lot: { select: { lotCode: true } },
    },
  },
} satisfies Prisma.OrderInclude;

type LoadedOrder = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

function mapOrder(order: LoadedOrder): OrderDto {
  return {
    id: order.id,
    customerId: order.customerId,
    status: order.status,
    totalCents: order.totalCents,
    stripeSessionId: order.stripeSessionId,
    createdAt: order.createdAt.toISOString(),
    items: order.items.map((item) => ({
      id: item.id,
      orderId: item.orderId,
      vendorId: item.vendorId,
      vendorName: item.vendor.name,
      vendorSlug: item.vendor.slug,
      productId: item.productId,
      productName: item.product.name,
      unitLabel: item.product.unitLabel,
      lotId: item.lotId,
      lotCode: item.lot.lotCode,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      lineTotalCents: item.lineTotalCents,
      fulfillmentStatus: item.fulfillmentStatus,
    })),
  };
}

export async function createAtomicCheckout(
  customerId: string,
  input: CreateCheckoutInput
): Promise<CheckoutSessionResultDto> {
  // Merge duplicate lotIds in the cart so atomic stock checks match total requested qty.
  const mergedQtyByLot = new Map<string, number>();
  for (const item of input.items) {
    mergedQtyByLot.set(
      item.lotId,
      (mergedQtyByLot.get(item.lotId) ?? 0) + item.quantity
    );
  }

  const lotIds = [...mergedQtyByLot.keys()];
  const now = new Date();

  const order = await prisma.$transaction(async (tx) => {
    const lots = await tx.perishableLot.findMany({
      where: { id: { in: lotIds } },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            unitLabel: true,
            priceCents: true,
            isActive: true,
            vendorId: true,
            vendor: { select: { id: true, name: true, slug: true, isActive: true } },
          },
        },
      },
    });

    const lotMap = new Map(lots.map((lot) => [lot.id, lot]));
    let totalCents = 0;

    const plannedItems: Array<{
      lotId: string;
      vendorId: string;
      productId: string;
      quantity: number;
      unitPriceCents: number;
      lineTotalCents: number;
      productName: string;
      unitLabel: string;
    }> = [];

    for (const lotId of lotIds) {
      const requestedQty = mergedQtyByLot.get(lotId) ?? 0;
      const lot = lotMap.get(lotId);

      if (!lot || !lot.product.isActive || !lot.product.vendor.isActive) {
        throw Errors.notFound(`Perishable lot ${lotId} is unavailable`);
      }

      if (lot.expiresAt.getTime() <= now.getTime()) {
        throw Errors.conflict(
          `Lot ${lot.lotCode} for ${lot.product.name} has expired`
        );
      }

      // Conditional atomic decrement: prevents overselling under concurrent checkouts.
      const decremented = await tx.perishableLot.updateMany({
        where: {
          id: lot.id,
          stock: { gte: requestedQty },
          expiresAt: { gt: now },
        },
        data: {
          stock: { decrement: requestedQty },
        },
      });

      if (decremented.count === 0) {
        throw Errors.conflict(
          `Insufficient stock for ${lot.product.name} (lot ${lot.lotCode})`
        );
      }

      const unitPriceCents = lot.product.priceCents;
      const lineTotalCents = unitPriceCents * requestedQty;
      totalCents += lineTotalCents;

      plannedItems.push({
        lotId: lot.id,
        vendorId: lot.vendorId,
        productId: lot.product.id,
        quantity: requestedQty,
        unitPriceCents,
        lineTotalCents,
        productName: lot.product.name,
        unitLabel: lot.product.unitLabel,
      });
    }

    return tx.order.create({
      data: {
        customerId,
        status: PrismaOrderStatus.PENDING,
        totalCents,
        items: {
          create: plannedItems.map((item) => ({
            lotId: item.lotId,
            vendorId: item.vendorId,
            productId: item.productId,
            quantity: item.quantity,
            unitPriceCents: item.unitPriceCents,
            lineTotalCents: item.lineTotalCents,
          })),
        },
      },
      include: ORDER_INCLUDE,
    });
  });

  const stripe = getStripeClient();
  let checkoutUrl: string | null = null;

  if (stripe) {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      client_reference_id: order.id,
      metadata: { orderId: order.id, customerId },
      line_items: order.items.map((item) => ({
        quantity: item.quantity,
        price_data: {
          currency: "usd",
          unit_amount: item.unitPriceCents,
          product_data: {
            name: `${item.product.name} (${item.vendor.name})`,
            description: `${item.product.unitLabel} — Lot ${item.lot.lotCode}`,
          },
        },
      })),
      success_url: `${env.CORS_ORIGIN}/orders?checkout=success&orderId=${order.id}`,
      cancel_url: `${env.CORS_ORIGIN}/cart?checkout=cancelled&orderId=${order.id}`,
    });

    await prisma.order.update({
      where: { id: order.id },
      data: { stripeSessionId: session.id },
    });

    order.stripeSessionId = session.id;
    checkoutUrl = session.url;
  }

  return {
    order: mapOrder(order),
    checkoutUrl,
    stripeConfigured: stripe !== null,
  };
}

export async function listCustomerOrders(customerId: string): Promise<OrderDto[]> {
  const orders = await prisma.order.findMany({
    where: { customerId },
    include: ORDER_INCLUDE,
    orderBy: { createdAt: "desc" },
  });
  return orders.map(mapOrder);
}

export async function listVendorOrderItems(
  vendorId: string
): Promise<VendorOrderItemDto[]> {
  const items = await prisma.orderItem.findMany({
    where: { vendorId },
    orderBy: { createdAt: "desc" },
    include: {
      order: {
        select: {
          status: true,
          createdAt: true,
          customer: { select: { name: true } },
        },
      },
      vendor: { select: { name: true, slug: true } },
      product: { select: { name: true, unitLabel: true } },
      lot: { select: { lotCode: true } },
    },
  });

  return items.map((item) => ({
    id: item.id,
    orderId: item.orderId,
    vendorId: item.vendorId,
    vendorName: item.vendor.name,
    vendorSlug: item.vendor.slug,
    productId: item.productId,
    productName: item.product.name,
    unitLabel: item.product.unitLabel,
    lotId: item.lotId,
    lotCode: item.lot.lotCode,
    quantity: item.quantity,
    unitPriceCents: item.unitPriceCents,
    lineTotalCents: item.lineTotalCents,
    fulfillmentStatus: item.fulfillmentStatus,
    orderStatus: item.order.status,
    customerName: item.order.customer.name,
    createdAt: item.order.createdAt.toISOString(),
  }));
}

export async function updateVendorOrderItemStatus(
  vendorId: string,
  itemId: string,
  fulfillmentStatus: FulfillmentStatus
): Promise<VendorOrderItemDto> {
  const existing = await prisma.orderItem.findUnique({
    where: { id: itemId },
    select: { id: true, vendorId: true },
  });

  if (!existing) {
    throw Errors.notFound("Order item not found");
  }

  if (existing.vendorId !== vendorId) {
    throw Errors.forbidden("Cross-vendor access is not permitted");
  }

  const updated = await prisma.orderItem.update({
    where: { id: itemId },
    data: { fulfillmentStatus: FULFILLMENT_MAP[fulfillmentStatus] },
    include: {
      order: {
        select: {
          status: true,
          createdAt: true,
          customer: { select: { name: true } },
        },
      },
      vendor: { select: { name: true, slug: true } },
      product: { select: { name: true, unitLabel: true } },
      lot: { select: { lotCode: true } },
    },
  });

  return {
    id: updated.id,
    orderId: updated.orderId,
    vendorId: updated.vendorId,
    vendorName: updated.vendor.name,
    vendorSlug: updated.vendor.slug,
    productId: updated.productId,
    productName: updated.product.name,
    unitLabel: updated.product.unitLabel,
    lotId: updated.lotId,
    lotCode: updated.lot.lotCode,
    quantity: updated.quantity,
    unitPriceCents: updated.unitPriceCents,
    lineTotalCents: updated.lineTotalCents,
    fulfillmentStatus: updated.fulfillmentStatus,
    orderStatus: updated.order.status,
    customerName: updated.order.customer.name,
    createdAt: updated.order.createdAt.toISOString(),
  };
}

export async function handleStripeWebhookEvent(
  rawBody: Buffer,
  signature: string | undefined
): Promise<{ received: true; duplicate: boolean }> {
  const stripe = getStripeClient();
  if (!stripe || !env.STRIPE_WEBHOOK_SECRET) {
    throw Errors.validation("Stripe webhook secret is not configured");
  }

  if (!signature) {
    throw Errors.unauthorized("Missing Stripe-Signature header");
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err: unknown) {
    logger.warn({ err }, "Stripe webhook signature verification failed");
    throw Errors.unauthorized("Invalid Stripe webhook signature");
  }

  if (event.type !== "checkout.session.completed") {
    return { received: true, duplicate: false };
  }

  const session = event.data.object;
  const orderId = session.metadata?.orderId ?? session.client_reference_id;
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : null;

  const result = await prisma.$transaction(async (tx) => {
    const existingEvent = await tx.stripeWebhookEvent.findUnique({
      where: { id: event.id },
      select: { id: true },
    });

    if (existingEvent) {
      return { duplicate: true };
    }

    await tx.stripeWebhookEvent.create({
      data: {
        id: event.id,
        type: event.type,
      },
    });

    if (orderId) {
      await tx.order.updateMany({
        where: {
          id: orderId,
          status: PrismaOrderStatus.PENDING,
        },
        data: {
          status: PrismaOrderStatus.PAID,
          stripeSessionId: session.id,
          stripePaymentIntentId: paymentIntentId,
        },
      });
    } else if (session.id) {
      await tx.order.updateMany({
        where: {
          stripeSessionId: session.id,
          status: PrismaOrderStatus.PENDING,
        },
        data: {
          status: PrismaOrderStatus.PAID,
          stripePaymentIntentId: paymentIntentId,
        },
      });
    }

    return { duplicate: false };
  });

  return { received: true, duplicate: result.duplicate };
}