# Free-Tier Deployment Guide (Neon + Render + Vercel)

## 1. Neon (PostgreSQL Free Tier)
- Create a project and copy the pooled `DATABASE_URL` (include `?sslmode=require`).
- Run migrations and seed against Neon once from a trusted machine:
  `DATABASE_URL="<neon_url>" npx prisma migrate deploy --workspace=apps/api`
  `DATABASE_URL="<neon_url>" npm run prisma:seed --workspace=apps/api`

## 2. Render (Express API Free Tier)
- Create a **Web Service** pointing to the repo root.
- Build command:
  `npm ci && npm run build --workspace=packages/shared && npm run prisma:generate --workspace=apps/api && npm run build --workspace=apps/api`
- Start command:
  `npm run start --workspace=apps/api`
- Environment variables:
  - `NODE_ENV=production`
  - `DATABASE_URL` (Neon pooled URL)
  - `JWT_SECRET` (strong 32+ char secret)
  - `CORS_ORIGIN` (your Vercel URL, e.g. `https://project1-12-2026.vercel.app`)
  - `STRIPE_SECRET_KEY` (`sk_test_...`)
  - `STRIPE_WEBHOOK_SECRET` (`whsec_...`)
- Health check path: `/health` (paired with `ColdStartBanner` on the frontend for ~1-minute spin-up).

## 3. Vercel (Next.js App Router Hobby Tier)
- Import the repo with **Root Directory** set to `apps/web` (or build via monorepo root with install/build overrides).
- Environment variables:
  - `NEXT_PUBLIC_API_URL` (your Render service URL)
  - `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (`pk_test_...`)
- After deploy, configure the Stripe Test Mode webhook endpoint to:
  `<render_url>/api/v1/orders/webhooks/stripe` for `checkout.session.completed`.