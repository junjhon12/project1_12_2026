# Paldea & Kanto Provisions (`project1_12_2026`)

Multi-Vendor Pokémon Provisions & By-Products Marketplace built with a feature-sliced TypeScript monorepo (`apps/web`, `apps/api`, `packages/shared`), PostgreSQL + Prisma, Zod, Stripe (Test Mode), and cached PokéAPI v2 metadata[cite: 7].

## Quick Start (Local)
1. Start Postgres: `npm run db:up`
2. Apply migrations & seed: `npm run prisma:migrate --workspace=apps/api` then `npm run prisma:seed --workspace=apps/api`
3. Build shared types & typecheck: `npm run build --workspace=packages/shared` then `npm run typecheck`
4. Run API & Web: `npm run dev:api` and `npm run dev:web`

## Docs & Review Workflow
- Architecture & RBAC matrix: `docs/ARCHITECTURE.md`[cite: 7]
- API conventions & envelopes: `docs/API_CONVENTIONS.md`[cite: 7]
- Free-tier deployment (Neon + Render + Vercel): `docs/DEPLOY.md`[cite: 7]
- Safe review bundle: `npm run pack:review` (outputs to git-ignored `ai-upload/`)[cite: 7]