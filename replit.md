# Nimbalkar Fireworks Billing System

A full-stack POS and billing web app for Nimbalkar Fireworks Mall — handles invoicing, product inventory, customer management, GST reports, and UPI QR payments.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/nimbalkar-billing run dev` — run the frontend (port 25295)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS v4, shadcn/ui, Wouter routing, React Query
- API: Express 5 with pino logging
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec) → `@workspace/api-client-react`
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth for all API types)
- `lib/api-client-react/src/generated/api.ts` — generated React Query hooks
- `lib/api-zod/src/generated/api.ts` — generated Zod schemas
- `lib/db/src/schema/` — Drizzle DB schema tables
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/nimbalkar-billing/src/pages/` — All frontend pages
- `artifacts/nimbalkar-billing/src/components/layout.tsx` — Sidebar layout
- `artifacts/nimbalkar-billing/src/hooks/use-auth.ts` — Auth hook (localStorage-based)

## Architecture decisions

- Contract-first API: OpenAPI spec drives codegen for both React hooks and Zod validation schemas
- Simple token auth: base64 of `userId:username:timestamp` stored in localStorage; checked server-side via middleware
- Invoice numbering: `{prefix}-{5-digit-padded}` (e.g. NF-00001), prefix configurable in settings
- GST calculated per line item at invoice creation time; stored on `invoice_items`
- Stock deducted atomically when invoice is created (not when paid)
- QR payment: UPI deep link `upi://pay?pa=...&am=...` generated server-side from settings

## Product

- **Login** — admin/admin123 or staff/staff123
- **POS Billing** — Product grid + invoice panel; supports cash/UPI/card/online; QR payment dialog; stock-aware
- **Invoices** — List, filter by status, mark paid, delete, print
- **Products** — Inventory with low stock alerts, search, category filter
- **Customers** — CRUD with GST number, purchase history
- **Reports** — Daily sales breakdown; monthly bar chart; GST report by rate
- **Dashboard** — KPI cards, revenue area chart, top products, low stock alerts
- **Settings** — Business info, UPI ID, invoice prefix, thermal printer width

## User preferences

- Premium light theme (blue primary, amber accent), inspired by Stripe/Linear
- No dark mode
- Indian Rupee (₹) formatting throughout
- Thermal print support: 58mm / 80mm selectable

## Gotchas

- After running `pnpm --filter @workspace/api-spec run codegen`, manually fix `lib/api-zod/src/index.ts` to only contain `export * from "./generated/api"` — codegen adds stale exports
- `lib/api-spec/orval.config.ts` must NOT have a `schemas` option — causes duplicate type conflicts
- `qrcode.react` v3+ uses named exports `QRCodeSVG` / `QRCodeCanvas` — no default export
- Do NOT run `pnpm dev` at workspace root

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
