import { describe, expect, it } from "vitest";
import { formatCents } from "./api.js";
import {
  CatalogQuerySchema,
  CreateCheckoutSchema,
  CreatePerishableLotSchema,
  CreateProductSchema,
} from "./schemas.js";

describe("shared contracts", () => {
  it("formats integer cents cleanly", () => {
    expect(formatCents(850)).toBe("$8.50");
    expect(formatCents(4500)).toBe("$45.00");
  });

  it("rejects non-integer or sub-minimum product prices", () => {
    expect(
      CreateProductSchema.safeParse({
        pokemonId: 25,
        name: "Spark Cut",
        description: "Valid description text",
        category: "MEAT",
        sourcingType: "RARE_CUT",
        priceCents: 12.5,
        unitLabel: "per 100g",
      }).success
    ).toBe(false);

    expect(
      CreateProductSchema.safeParse({
        pokemonId: 25,
        name: "Spark Cut",
        description: "Valid description text",
        category: "MEAT",
        sourcingType: "RARE_CUT",
        priceCents: 25,
        unitLabel: "per 100g",
      }).success
    ).toBe(false);
  });

  it("requires expiresAt strictly after harvestedAt", () => {
    const invalid = CreatePerishableLotSchema.safeParse({
      productId: "prod_1",
      lotCode: "LOT-001",
      stock: 10,
      harvestedAt: "2026-12-20T00:00:00.000Z",
      expiresAt: "2026-12-19T00:00:00.000Z",
    });
    expect(invalid.success).toBe(false);
  });

  it("coerces catalog query params and caps page size", () => {
    const parsed = CatalogQuerySchema.safeParse({
      page: "2",
      limit: "500",
      sort: "expiring_soon",
    });
    expect(parsed.success).toBe(false);

    const valid = CatalogQuerySchema.safeParse({
      page: "2",
      limit: "24",
      minPriceCents: "500",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.page).toBe(2);
      expect(valid.data.minPriceCents).toBe(500);
    }
  });

  it("rejects empty checkout carts", () => {
    expect(CreateCheckoutSchema.safeParse({ items: [] }).success).toBe(false);
  });
});