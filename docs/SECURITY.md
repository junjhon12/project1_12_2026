# Security Policy

## Reporting Vulnerabilities
Please report security issues privately via GitHub Security Advisories or directly to the repository maintainer rather than opening a public issue with exploit details.

## Controls & Boundaries
* **Secrets:** Never commit `.env`, `.env.*`, `private/`, or real API keys. `.env.example` contains key names only.
* **Auth & RBAC:** JWT bearer verification enforces `ADMIN`, `MEMBER`, and `CUSTOMER` roles; vendor-scoped routes must filter by `vendorId` from the authenticated context.
* **Webhook Integrity:** Stripe webhook endpoints require raw request bytes and HMAC signature verification, failing closed (`400`/`401`) when unconfigured or invalid.
* **Transport & Headers:** Helmet security headers, strict CORS allowlists, `X-Request-Id` correlation, and Zod input validation are enforced across API routes.