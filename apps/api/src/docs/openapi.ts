export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Pokémon Provisions Marketplace API",
    version: "0.1.0",
    description:
      "Multi-tenant marketplace API with 3-tier RBAC, cached PokéAPI v2 metadata, perishable lot tracking, atomic stock locking, and Stripe webhooks.",
  },
  servers: [{ url: "http://localhost:4000", description: "Local dev" }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
  },
  paths: {
    "/health": {
      get: { summary: "Health check and DB ping", responses: { "200": { description: "OK" } } },
    },
    "/api/v1/auth/demo": {
      post: { summary: "One-click Guest Demo login (ADMIN, MEMBER, CUSTOMER)", responses: { "200": { description: "Token + user" } } },
    },
    "/api/v1/products": {
      get: { summary: "Multi-facet catalog (excludes expired/depleted lots)", responses: { "200": { description: "Paginated products" } } },
    },
    "/api/v1/vendors": {
      get: { summary: "List active regional vendors", responses: { "200": { description: "Vendors" } } },
    },
    "/api/v1/vendors/me/products": {
      get: { summary: "List tenant-scoped vendor products", security: [{ bearerAuth: [] }], responses: { "200": { description: "Products" } } },
      post: { summary: "Create product + cache PokéAPI metadata (ADMIN)", security: [{ bearerAuth: [] }], responses: { "201": { description: "Created" } } },
    },
    "/api/v1/orders/checkout": {
      post: { summary: "Atomic stock lock + Stripe Checkout session", security: [{ bearerAuth: [] }], responses: { "201": { description: "Order" } } },
    },
    "/api/v1/orders/webhooks/stripe": {
      post: { summary: "Idempotent Stripe checkout.session.completed webhook", responses: { "200": { description: "Received" } } },
    },
  },
} as const;