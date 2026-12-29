import request from "supertest";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    $queryRaw: vi.fn(),
    $disconnect: vi.fn(),
  },
}));

import { createApp } from "../../app.js";
import { signAccessToken } from "../auth/jwt.js";

describe("Orders webhook & RBAC negative controls", () => {
  const app = createApp();

  it("rejects Stripe webhooks when signature header is missing", async () => {
    const res = await request(app)
      .post("/api/v1/orders/webhooks/stripe")
      .set("Content-Type", "application/json")
      .set("X-Request-Id", "req-missing-sig")
      .send(JSON.stringify({ id: "evt_missing_sig", type: "checkout.session.completed" }));

    expect([400, 401]).toContain(res.status);
    expect(res.headers["x-request-id"]).toBe("req-missing-sig");
  });

  it("rejects non-vendor callers from vendor order fulfillment routes", async () => {
    const customerToken = signAccessToken({
      userId: "cust_1",
      email: "shopper@example.test",
      role: "CUSTOMER",
      isDemo: false,
      vendorId: null,
    });

    const res = await request(app)
      .patch("/api/v1/orders/items/item_1/status")
      .set("Authorization", `Bearer ${customerToken}`)
      .set("X-Request-Id", "req-rbac-deny")
      .send({ fulfillmentStatus: "PACKED" });

    expect([401, 403, 404]).toContain(res.status);
    expect(res.headers["x-request-id"]).toBe("req-rbac-deny");
  });
});