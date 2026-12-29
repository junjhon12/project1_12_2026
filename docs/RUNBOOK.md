# Operations Runbook — Paldea & Kanto Provisions

## Correlation & Logging (`X-Request-Id`)
* `attachRequestId` honors an incoming `X-Request-Id` header or generates a UUID, stores it on `res.locals.requestId`, and echoes it on responses.
* `pino-http` attaches `requestId` to structured JSON logs and redacts `Authorization` headers.
* To trace a failed checkout or webhook, grep logs by `requestId` and match it against the client's `X-Request-Id` response header.

## Stripe Webhooks & Raw Body Guard
* `/api/v1/orders/webhooks/stripe` **must** stay registered before `express.json()` and use `express.raw({ type: "application/json" })`.
* Both `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` must be set for signature verification (`constructEvent`).
* Duplicate `checkout.session.completed` deliveries are deduplicated via `StripeWebhookEvent` inside a Prisma transaction (`duplicate: true`).

## Rate Limiting
* Global `/api`: 200 req / 15 min.
* Auth `/api/v1/auth`: 25 req / 15 min.
* Checkout `/api/v1/orders/checkout`: 20 req / 60 sec.
* Expect `429 RATE_LIMITED` under bursty load tests; space out scripted checks or use distinct test headers where appropriate.

## Free-Tier Hosting (Neon + Render + Vercel)
* **Cold starts:** Render free instances may sleep after inactivity; `ColdStartBanner` surfaces expected wake-up latency on initial requests.
* **Connection pooling:** Use Neon's pooled connection string for runtime `DATABASE_URL` and keep Prisma transactions short (stock checks + order creation only; Stripe session creation runs outside the DB transaction).