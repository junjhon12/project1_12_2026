# AGENTS.md — Multi-Vendor Pokémon Provisions Marketplace

## Architecture
- Monorepo: `apps/web` (Next.js App Router + Tailwind), `apps/api` (Express + Prisma + Zod), `packages/shared` (Zod schemas, enums, shared types).
- Hosting: Vercel (web), Render Free Tier (api), Neon Free Tier (PostgreSQL).

## Strict Coding Rules
1. ZERO `any` types anywhere (including `catch` blocks, tests, and API responses). Enforce `"strict": true` and `"noImplicitAny": true`. Use `unknown` with type guards, Prisma types, and `z.infer<typeof schema>`.
2. Mobile-first & accessible UI: Start with base mobile Tailwind classes, then scale with `sm:`, `md:`, `lg:`. Use semantic HTML (`<main>`, `<nav>`, `<section>`, `<button>`, `<label>`) and keyboard-accessible controls. Target 90+ Mobile Lighthouse.
3. Multi-tenant isolation: Every vendor management query MUST be scoped by `vendorId` via Express middleware. Never allow cross-vendor reads or writes.
4. RBAC: Enforce `ADMIN` (Vendor Owner), `MEMBER` (Butcher/Packer), and `CUSTOMER` (Shopper), plus one-click Guest Demo login.
5. Safe money & perishable tracking: Store prices as integer `priceCents`. Track `harvestedAt` / `expiresAt` and auto-exclude expired lots from storefronts.
6. Atomic stock locking: Decrement stock inside a PostgreSQL transaction (`WHERE stock >= requestedQty`).
7. PokéAPI v2 caching: Fetch source Pokémon artwork/metadata once on the server and persist in PostgreSQL—never call PokéAPI from the client.
8. Defensive API: Validate all inputs (body, query, params) with shared Zod schemas. Return consistent JSON error envelopes; never leak stack traces.

## Workflow Commands
- `npm run pack:review` — Rebuilds `ai-upload/` and `FILE_TREE.txt` for safe external review.
