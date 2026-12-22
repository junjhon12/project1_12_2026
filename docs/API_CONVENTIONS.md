# API Conventions — Pokémon Provisions Marketplace

## Base URL & Versioning
- Local API: `http://localhost:4000/api/v1`
- OpenAPI Docs: `/api-docs`
- Health Check: `GET /health` (used by Render & frontend cold-start banner)

## Standard Success Envelope
All `2xx` responses return a consistent JSON shape:

```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "totalPages": 3
  }
}