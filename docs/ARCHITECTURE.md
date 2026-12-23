# System Architecture — Multi-Vendor Pokémon Provisions Marketplace

## 1. High-Level System Flow
- **Frontend (`apps/web`)**: Next.js (App Router) + Tailwind CSS on Vercel (Hobby). Talks exclusively to `apps/api` via a strictly typed fetch client. Never calls PokéAPI directly.
- **Backend (`apps/api`)**: Node.js + Express + Prisma + Zod on Render (Free). Owns auth, RBAC, tenant scoping, PokéAPI v2 caching, atomic stock transactions, and Stripe Checkout/webhooks.
- **Database**: PostgreSQL 16 (local Docker Compose / Neon Free Tier).
- **Shared Contract (`packages/shared`)**: Single source of truth for Zod schemas, enums, and inferred TypeScript types (`z.infer`).

---

## 2. 3-Tier RBAC & Multi-Tenant Matrix

Every vendor-scoped route passes through `requireAuth` -> `requireRole(...)` -> `requireTenantScope`. All vendor queries enforce `WHERE vendorId = req.auth.vendorId`.

| Capability | `CUSTOMER` (Shopper) | `MEMBER` (Butcher / Packer) | `ADMIN` (Vendor Owner) |
| :--- | :---: | :---: | :---: |
| Browse active storefront & filter catalog | Yes | Yes | Yes |
| Multi-vendor cart & Stripe Checkout | Yes | Yes | Yes |
| View own order history | Yes | Yes | Yes |
| View own vendor's products & perishable lots | No (`403`) | Yes (own `vendorId`) | Yes (own `vendorId`) |
| Add perishable lots & update lot stock | No (`403`) | Yes (own `vendorId`) | Yes (own `vendorId`) |
| Pack / update fulfillment status on own vendor's order items | No (`403`) | Yes (own `vendorId`) | Yes (own `vendorId`) |
| Create / edit / archive products & set `priceCents` | No (`403`) | No (`403`) | Yes (own `vendorId`) |
| Manage vendor profile, staff (`MEMBER`), & analytics | No (`403`) | No (`403`) | Yes (own `vendorId`) |
| Read or mutate another vendor's records | No (`403`) | No (`403`) | No (`403`) |

> **Guest Demo Login**: One-click demo endpoints issue short-lived tokens for seeded demo accounts (`CUSTOMER`, `MEMBER`, or `ADMIN`) flagged with `isDemo = true`.

---

## 3. Critical Data Integrity Guarantees
1. **Cached PokéAPI v2 Sync**: On product creation, `apps/api` checks `PokemonMetadata` by `pokemonId`. Only on a cache miss does it fetch PokéAPI v2 once and persist artwork/types in PostgreSQL.
2. **Perishable Auto-Filtering**: Public storefront queries always filter `PerishableLot` by `expiresAt > NOW()` and `stock > 0`.
3. **Atomic Stock Locking**: Checkout runs inside `prisma.$transaction`, executing conditional decrements (`WHERE id = lotId AND stock >= qty AND expiresAt > NOW()`). If any lot fails the check, the entire transaction rolls back cleanly.
4. **Idempotent Stripe Webhooks**: `checkout.session.completed` checks `StripeWebhookEvent.id` (Stripe's `evt_*` ID) inside a transaction before finalizing the order so duplicate deliveries are safely ignored.

---

## 4. Entity-Relationship Diagram

```mermaid
erDiagram
    VENDOR ||--o{ USER : employs
    VENDOR ||--o{ PRODUCT : lists
    VENDOR ||--o{ PERISHABLE_LOT : owns
    VENDOR ||--o{ ORDER_ITEM : fulfills
    POKEMON_METADATA ||--o{ PRODUCT : sources
    PRODUCT ||--o{ PERISHABLE_LOT : tracked_in
    USER ||--o{ ORDER : places
    ORDER ||--|{ ORDER_ITEM : contains
    PRODUCT ||--o{ ORDER_ITEM : referenced_by
    PERISHABLE_LOT ||--o{ ORDER_ITEM : allocated_from

    VENDOR {
        string id PK
        string slug UK
        string name
        string region
        boolean isActive
    }
    USER {
        string id PK
        string email UK
        string role
        boolean isDemo
        string vendorId FK
    }
    POKEMON_METADATA {
        int id PK
        string name UK
        string displayName
        string artworkUrl
        string[] types
        datetime fetchedAt
    }
    PRODUCT {
        string id PK
        string vendorId FK
        int pokemonId FK
        string slug
        string name
        string category
        string sourcingType
        int priceCents
        string unitLabel
        boolean isActive
    }
    PERISHABLE_LOT {
        string id PK
        string productId FK
        string vendorId FK
        string lotCode
        int stock
        datetime harvestedAt
        datetime expiresAt
    }
    ORDER {
        string id PK
        string customerId FK
        string status
        int totalCents
        string stripeSessionId UK
    }
    ORDER_ITEM {
        string id PK
        string orderId FK
        string vendorId FK
        string productId FK
        string lotId FK
        int quantity
        int unitPriceCents
        int lineTotalCents
        string fulfillmentStatus
    }
    STRIPE_WEBHOOK_EVENT {
        string id PK
        string type
        datetime processedAt
    }