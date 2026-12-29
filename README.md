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

## Testing Scripts
* **Unit tests (no DB required):** `npm test` (excludes `*.integration.test.ts` once split in `apps/api/package.json`)
* **Postgres integration tests:** `npm run test:integration --workspace=apps/api`
* **Review bundle:** `npm run pack:review` (writes to git-ignored `ai-upload/`)