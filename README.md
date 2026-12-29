# Paldea & Kanto Provisions

Multi-vendor Pokémon provisions & butcher marketplace built as a feature-sliced TypeScript monorepo (`apps/web`, `apps/api`, `packages/shared`) with Next.js App Router, Express, Prisma/PostgreSQL, Zod, Stripe (Test Mode), and server-cached PokéAPI v2 metadata.

* **Live Storefront (Vercel):** https://project1-12-2026-4312.vercel.app
* **API Docs / Swagger (Render):** https://project1-12-2026.onrender.com/api-docs
* **Status:** Active work-in-progress — core vertical slice deployed on a free-tier stack; CI integration hardening in flight.

## Demo Walkthrough
[![Paldea & Kanto Provisions Walkthrough](Showcase-ezgif.com-video-to-gif-converter.gif)](![alt text](Showcase-ezgif.com-video-to-gif-converter.gif))

## Engineering Highlights
* **Multi-Tenant Isolation & RBAC:** Queries scoped by `vendorId` across `ADMIN`, `MEMBER`, and `CUSTOMER` roles, plus one-click Guest Demo logins for fast permission reviews.
* **Atomic Inventory Locking:** Conditional PostgreSQL updates inside transactions (`stock >= requestedQty`, active/non-expired lots) prevent overselling under concurrent checkouts.
* **Safe Money Math & Perishables:** Integer-cent pricing (`priceCents`), `harvestedAt` / `expiresAt` tracking, composite indexes, and automatic exclusion of expired lots.
* **Webhook Idempotency & Observability:** Raw-body Stripe signature verification, `StripeWebhookEvent` deduplication, `pino-http` structured logging, and `X-Request-Id` correlation.
* **Shared Contracts & Strict TS:** End-to-end Zod schemas in `@provisions/shared`, centralized error envelopes, and strict TypeScript (`no `any``).

## Monorepo Layout
* `apps/web` — Mobile-first Next.js (App Router) storefront, catalog filters, and demo RBAC views.
* `apps/api` — Express REST API, Prisma schema/seed, auth/RBAC middleware, atomic orders, and Stripe webhooks.
* `packages/shared` — Shared enums, DTOs, and Zod validation schemas.
* `docs/` — Architecture, RBAC matrix, API conventions, and deployment notes.
* `scripts/pack-review.mjs` — Builds a sanitized review bundle in git-ignored `ai-upload/`.

## Quick Start (Local)
1. Copy `.env.example` to local `.env` files (never commit secrets or `.env*`).
2. Start PostgreSQL: `npm run db:up`
3. Generate client, migrate, and seed: `npm run prisma:generate --workspace=apps/api`, `npm run prisma:migrate --workspace=apps/api`, `npm run prisma:seed --workspace=apps/api`
4. Build shared contracts & typecheck: `npm run build --workspace=packages/shared && npm run typecheck`
5. Run API & Web: `npm run dev:api` and `npm run dev:web`

## Testing Scripts
* **Unit & security tests (offline):** `npm test` (excludes `*.integration.test.ts` by default)
* **Postgres integration tests:** Set `RUN_INTEGRATION=true` (and DB on `127.0.0.1:5433`), then `npm run test:integration --workspace=apps/api`
* **Review bundle:** `npm run pack:review` (writes to git-ignored `ai-upload/`)

## Checkout & Webhook Sequence

```mermaid
sequenceDiagram
    autonumber
    participant Client as Next.js Web
    participant API as Express API
    participant DB as PostgreSQL (Prisma)
    participant Stripe as Stripe Checkout / Webhooks

    Client->>API: POST /api/v1/orders/checkout (Bearer JWT, X-Request-Id)
    API->>DB: $transaction: conditional updateMany (stock >= qty, expiresAt > now)
    alt Stock available
        DB-->>API: Order (PENDING) + decremented PerishableLot
        API->>Stripe: Create Checkout Session (metadata.orderId)
        API-->>Client: 201 Created + X-Request-Id
    else Contention / Expired
        DB-->>API: 0 rows updated
        API-->>Client: 409 Conflict + X-Request-Id
    end

    Stripe->>API: POST /api/v1/orders/webhooks/stripe (raw body + Stripe-Signature)
    API->>API: Verify HMAC signature & check STRIPE_WEBHOOK_SECRET
    API->>DB: $transaction: upsert/check StripeWebhookEvent.id
    alt First delivery
        DB-->>API: Mark Order PAID
        API-->>Stripe: 200 { received: true, duplicate: false }
    else Replayed event
        DB-->>API: Skip duplicate mutation
        API-->>Stripe: 200 { received: true, duplicate: true }
    end
```

## Proof Files & Docs
* Concurrency & Webhook Idempotency: `apps/api/src/modules/orders/orders.integration.test.ts`[cite: 11]
* Architecture & RBAC Matrix: `docs/ARCHITECTURE.md`[cite: 11, 12]
* API Conventions & Envelopes: `docs/API_CONVENTIONS.md`[cite: 11, 12]
* Deployment & Free-Tier Ops: `docs/DEPLOY.md` (note: Render free instances may cold-start on first request)[cite: 11, 12, 14]