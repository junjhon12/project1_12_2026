import { createHmac } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const testConfig = vi.hoisted(() => {
  const stripeSecretKey = "sk_test_integration_dummy_key";
  const stripeWebhookSecret = "whsec_test_secret";
  process.env.STRIPE_SECRET_KEY = stripeSecretKey;
  process.env.STRIPE_WEBHOOK_SECRET = stripeWebhookSecret;
  return { stripeSecretKey, stripeWebhookSecret };
});

vi.mock("../../config/env.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../config/env.js")>();
  return {
    ...actual,
    env: {
      ...actual.env,
      STRIPE_SECRET_KEY: testConfig.stripeSecretKey,
      STRIPE_WEBHOOK_SECRET: testConfig.stripeWebhookSecret,
    },
  };
});

vi.mock("stripe", () => {
  let sessionSeq = 0;

  class MockStripe {
    checkout = {
      sessions: {
        create: async () => {
          sessionSeq += 1;
          return {
            id: `cs_test_integration_${Date.now()}_${sessionSeq}`,
            url: "https://checkout.test/integration-mock",
          };
        },
      },
    };

    webhooks = {
      constructEvent: (
        rawBody: Buffer,
        signature: string,
        secret: string
      ): unknown => {
        if (!signature || !secret) {
          throw new Error("Missing Stripe signature or webhook secret");
        }
        const parsed: unknown = JSON.parse(rawBody.toString("utf8"));
        return parsed;
      },
    };
  }

  return { default: MockStripe };
});

import { createApp } from "../../app.js";
import { prisma } from "../../lib/prisma.js";
import { signAccessToken } from "../auth/jwt.js";

function buildStripeTestSignature(payload: string, secret: string): string {
  const timestamp = Math.floor(Date.now() / 1000);
  const signedPayload = `${timestamp}.${payload}`;
  const signature = createHmac("sha256", secret)
    .update(signedPayload)
    .digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

describe("Orders concurrency & Stripe webhook idempotency", () => {
  const app = createApp();
  const webhookSecret = testConfig.stripeWebhookSecret;

  let customerToken = "";
  let singleUnitLotId = "";
  let webhookLotId = "";
  let webhookOrderId = "";
  let createdVendorId = "";
  let createdProductId = "";
  let createdCustomerId = "";
  const createdEventIds: string[] = [];

  beforeAll(async () => {
    const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const vendor = await prisma.vendor.create({
      data: {
        slug: `test-vendor-${suffix}`,
        name: `Test Vendor ${suffix}`,
        region: "Kanto",
        description: "Integration test vendor",
      },
    });
    createdVendorId = vendor.id;

    const pokemon = await prisma.pokemonMetadata.upsert({
      where: { id: 79 },
      update: {},
      create: {
        id: 79,
        name: "slowpoke",
        displayName: "Slowpoke",
        spriteUrl: "https://example.com/sprite.png",
        artworkUrl: "https://example.com/artwork.png",
        types: ["water", "psychic"],
      },
    });

    const product = await prisma.product.create({
      data: {
        vendorId: vendor.id,
        pokemonId: pokemon.id,
        slug: `test-cut-${suffix}`,
        name: "Test Cut",
        description: "Integration test product",
        category: "MEAT",
        sourcingType: "RARE_CUT",
        priceCents: 2500,
        unitLabel: "500g",
      },
    });
    createdProductId = product.id;

    const now = new Date();
    const future = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const raceLot = await prisma.perishableLot.create({
      data: {
        productId: product.id,
        vendorId: vendor.id,
        lotCode: `RACE-${suffix}`,
        stock: 1,
        harvestedAt: now,
        expiresAt: future,
      },
    });
    singleUnitLotId = raceLot.id;

    const webhookLot = await prisma.perishableLot.create({
      data: {
        productId: product.id,
        vendorId: vendor.id,
        lotCode: `HOOK-${suffix}`,
        stock: 5,
        harvestedAt: now,
        expiresAt: future,
      },
    });
    webhookLotId = webhookLot.id;

    const customer = await prisma.user.create({
      data: {
        email: `buyer-${suffix}@example.test`,
        passwordHash: "not-used-in-jwt-test",
        name: "Test Buyer",
        role: "CUSTOMER",
      },
    });
    createdCustomerId = customer.id;
    customerToken = signAccessToken({
      userId: customer.id,
      email: customer.email,
      role: customer.role,
      isDemo: customer.isDemo,
      vendorId: null,
    });

    const order = await prisma.order.create({
      data: {
        customerId: customer.id,
        status: "PENDING",
        totalCents: 2500,
        items: {
          create: {
            vendorId: vendor.id,
            productId: product.id,
            lotId: webhookLot.id,
            quantity: 1,
            unitPriceCents: 2500,
            lineTotalCents: 2500,
          },
        },
      },
    });
    webhookOrderId = order.id;
  });

  afterAll(async () => {
    if (createdEventIds.length > 0) {
      await prisma.stripeWebhookEvent.deleteMany({
        where: { id: { in: createdEventIds } },
      });
    }
    await prisma.orderItem.deleteMany({ where: { vendorId: createdVendorId } });
    await prisma.order.deleteMany({ where: { customerId: createdCustomerId } });
    await prisma.perishableLot.deleteMany({ where: { vendorId: createdVendorId } });
    await prisma.product.deleteMany({ where: { id: createdProductId } });
    await prisma.user.deleteMany({ where: { id: createdCustomerId } });
    await prisma.vendor.deleteMany({ where: { id: createdVendorId } });
    await prisma.$disconnect();
  });

  it("prevents overselling when two checkouts race for the final unit", async () => {
    const body = { items: [{ lotId: singleUnitLotId, quantity: 1 }] };

    const [resA, resB] = await Promise.all([
      request(app)
        .post("/api/v1/orders/checkout")
        .set("Authorization", `Bearer ${customerToken}`)
        .set("X-Request-Id", "req-race-a")
        .send(body),
      request(app)
        .post("/api/v1/orders/checkout")
        .set("Authorization", `Bearer ${customerToken}`)
        .set("X-Request-Id", "req-race-b")
        .send(body),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    expect(resA.headers["x-request-id"]).toBe("req-race-a");
    expect(resB.headers["x-request-id"]).toBe("req-race-b");

    const lot = await prisma.perishableLot.findUnique({
      where: { id: singleUnitLotId },
      select: { stock: true },
    });
    expect(lot?.stock).toBe(0);
  });

  it("deduplicates replayed checkout.session.completed events", async () => {
    const eventId = `evt_idem_${Date.now()}`;
    createdEventIds.push(eventId);

    const sessionId = `cs_test_${Date.now()}`;
    const payload = JSON.stringify({
      id: eventId,
      object: "event",
      type: "checkout.session.completed",
      data: {
        object: {
          id: sessionId,
          client_reference_id: webhookOrderId,
          metadata: { orderId: webhookOrderId },
        },
      },
    });
    const signature = buildStripeTestSignature(payload, webhookSecret);

    const first = await request(app)
      .post("/api/v1/orders/webhooks/stripe")
      .set("Content-Type", "application/json")
      .set("Stripe-Signature", signature)
      .send(payload);

    const second = await request(app)
      .post("/api/v1/orders/webhooks/stripe")
      .set("Content-Type", "application/json")
      .set("Stripe-Signature", signature)
      .send(payload);

    expect(first.status, JSON.stringify(first.body)).toBe(200);
    expect(second.status, JSON.stringify(second.body)).toBe(200);
    expect(second.body?.data?.duplicate).toBe(true);

    const order = await prisma.order.findUnique({
      where: { id: webhookOrderId },
      select: { status: true },
    });
    expect(order?.status).toBe("PAID");

    const lot = await prisma.perishableLot.findUnique({
      where: { id: webhookLotId },
      select: { stock: true },
    });
    expect(lot?.stock).toBeGreaterThanOrEqual(0);
  });
});