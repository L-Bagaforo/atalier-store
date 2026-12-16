# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Stack

Next.js 16 (App Router, Turbopack) + React 19 + TypeScript (strict) + Tailwind CSS v4 + Better Auth + Drizzle ORM on Neon Postgres. The storefront UI (homepage, product pages) reads its catalog (categories, products, per-size stock) from Postgres. Customers can sign up, sign in and out with email and password (unverified); the bag and wishlist live in cookies. Signed-in customers pay through Stripe-hosted Checkout, which creates orders in Postgres. Admins (Better Auth admin plugin role) get a protected `/admin` area, including a read-only order list.

**Next.js 16 differs from older versions.** Before writing Next.js code, read the relevant guide in `node_modules/next/dist/docs/` (`app/`, `architecture/`, `index.md`, `llms.txt`). Notable in `next.config.ts`: `cacheComponents: true` and `partialPrefetching: true` are enabled, which change how data fetching, caching and dynamic rendering work. Layouts/pages use the global typed helpers (e.g. `LayoutProps<"/">`, `PageProps<...>`) rather than hand-written prop types.

## Commands

```bash
npm run dev          # dev server (http://localhost:3000)
npm run build        # production build
npm run lint         # ESLint (flat config, eslint-config-next core-web-vitals + typescript)
npm run typecheck    # tsc --noEmit

npm run auth:generate  # generate Better Auth tables into src/db/schema/auth.ts from src/lib/auth.ts
npm run db:generate    # SQL migrations from src/db/schema -> drizzle/
npm run db:migrate     # apply migrations
npm run db:push        # push schema directly (prototyping only)
npm run db:studio      # Drizzle Studio
npm run db:seed        # upsert the sample catalog from src/db/seed-data.ts (idempotent)
npm run admin:grant -- <email>  # give an existing account the admin role
```

There is no test framework configured yet.

Environment: copy `.env.example` to `.env.local` and set `DATABASE_URL` (Neon pooled connection string; drizzle-kit uses `DATABASE_URL_UNPOOLED` instead when set), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`, `STRIPE_SECRET_KEY` (a restricted `rk_` key: Checkout Sessions write, PaymentIntents read; `src/lib/stripe.ts` throws at import without it, so `next build` needs it too), `STRIPE_WEBHOOK_SECRET` (`whsec_`; locally from `stripe listen --forward-to localhost:3000/api/stripe/webhook`) and `CRON_SECRET` (bearer token for `/api/cron/reconcile-orders`). `drizzle.config.ts` loads env via `@next/env`, so drizzle-kit reads `.env.local` the same way Next.js does. All `.env*` files except `.env.example` are gitignored.

## Architecture

- **Path alias:** `@/*` → `src/*`.
- **Database (`src/db/`):** `src/db/index.ts` exports a single `db` built with the Neon **HTTP** driver (`drizzle-orm/neon-http`) — stateless, no interactive transactions. It imports `server-only` and throws at import if `DATABASE_URL` is missing, so it must never be imported from client components. All tables live in `src/db/schema/` and must be re-exported from `src/db/schema/index.ts`; that barrel is what both drizzle-kit (`schema: "./src/db/schema"`) and the Drizzle client/Better Auth adapter consume.
- **Catalog (`src/db/schema/catalog.ts`):** `categories` 1─< `products` 1─< `product_stock`. Prices are stored as integer `price_cents`; images are a `jsonb` array of `{src, alt}` (first is primary, and each `src` must match the Unsplash patterns allowed in `next.config.ts`); stock is one row per product and size (`"One size"` for single-size items). Stock rows are not product variants: they have no SKU or price of their own. Products and categories have a `status` (`draft` | `active` | `archived`); nothing is hard-deleted. `stock_adjustments` is the audit log of admin stock changes.
- **Catalog reads (`src/db/queries/catalog.ts`):** server-only `"use cache"` functions (`cacheLife("minutes")`, tagged `"catalog"` and `product:<slug>`) that map rows to the `Product` type in `src/lib/products.ts`. That file holds only types and pure helpers because client components import it; never import `@/db` there. Editorial content (hero, nav, collections, category tile photos) stays in `src/lib/catalog.ts`. `generateStaticParams` for `/products/[slug]` reads the database, so `next build` needs `DATABASE_URL` and a seeded database with at least one active product (Cache Components requires at least one param). **Every storefront query must filter to live rows** (`isLive` / `isActiveCategory`: active product in an active category); the one exception is `getProductsBySlugs`, which still resolves saved bag/wishlist slugs but zeroes the stock of non-live products so they show as sold out.
- **Admin catalog:** admin reads live in `src/db/queries/admin-catalog.ts` and are deliberately **not** cached. Mutations are server actions in `src/app/admin/{products,categories}/actions.ts`: `requireAdmin()` → validate → write → `invalidateCatalog()` (`src/lib/admin-cache.ts`, which calls `updateTag`). Admins set an absolute stock count per size, but the form also sends the count they saw (`expected`) and the update applies only `where quantity = expected` (optimistic check; on conflict the action calls `refresh()` and asks them to retry). It is one SQL statement that also inserts the audit row with the difference (CTE), since neon-http has no interactive transactions; raw-SQL `INSERT ... SELECT` parameters need explicit casts (`::int`, `::stock_adjustment_reason`). Slugs can only change while a row is a draft. Client-safe admin types/labels/helpers are in `src/lib/admin-catalog.ts`; shared admin UI is in `src/components/admin/`. Form fields use the `field` utility plus `field-select` / `field-textarea`.
- **Seeding:** `src/db/seed.ts` runs under tsx outside Next.js, so it creates its own Neon client and uses relative imports (not `@/db`, which is `server-only`).
- **Auth:** `src/lib/auth.ts` is the server-only Better Auth instance using the Drizzle adapter (`provider: "pg"`) over the same schema barrel. Sign-in methods/providers get added here. `nextCookies()` must remain the **last** plugin so cookies set in server actions are applied. `Session` type is inferred from `auth.$Infer.Session`. The catch-all route `src/app/api/auth/[...all]/route.ts` exposes it via `toNextJsHandler`. Client-side code uses `authClient` from `src/lib/auth-client.ts` (base URL from `NEXT_PUBLIC_APP_URL`).
- **Adding auth tables workflow:** configure `src/lib/auth.ts` → `npm run auth:generate` → add `export * from "./auth";` to `src/db/schema/index.ts` → `npm run db:generate` + `npm run db:migrate`. The CLI can't load the config while `src/lib/auth.ts` or `src/db/index.ts` import `server-only`; for small changes, add the columns the plugin's `schema.mjs` declares to `src/db/schema/auth.ts` by hand instead.
- **Routes:** storefront pages live in the `src/app/(store)` route group, whose layout draws the site header and footer; the root layout only holds `<html>`, fonts and global CSS. The root `not-found.tsx` draws the storefront chrome itself.
- **Admin:** the `admin()` plugin adds `user.role`/`user.banned`; roles are granted only by `npm run admin:grant` (never by email at sign-up, since addresses are unverified). `requireAdmin()` in `src/lib/admin.ts` redirects signed-out visitors to sign-in and 404s non-admins. **Every admin page (inside its own `<Suspense>`), server action and route handler must call it.** A check in `src/app/admin/layout.tsx` would not protect them: Next.js renders a page separately from its layout and sends it in the RSC payload regardless, and server actions are public endpoints. Sign-out is the `signOut` server action in `src/lib/auth-actions.ts`.
- **Orders (`src/db/schema/orders.ts`, migration `0004_orders`):**
  - Tables: `orders` 1─< `order_items`, plus `stripe_events`.
    - Every order belongs to a signed-in customer (`user_id` not null, `on delete restrict`).
    - `order_items` is a snapshot of name, SKU, color, size, image and `unit_price_cents`, copied from `products` on the server.
    - `stripe_events` holds Stripe webhook event ids (`evt_…`), for deduplication.
  - Two separate states:
    - `status`, the order's life: `pending` (checkout open, stock held), `confirmed`, `needs_review`, `expired`, `cancelled`.
    - `payment_status`, only what Stripe reports: `unpaid`, `processing`, `paid`, `failed`.
  - Check constraints keep them consistent:
    - `paid` ⇔ `paid_at` set, plus the amount paid and the session id recorded.
    - `confirmed` ⇒ paid in full (`amount_paid_cents = total_cents`) with a PaymentIntent.
    - `pending` ⇒ `unpaid` or `processing`.
    - `expired` / `cancelled` ⇒ `stock_released_at` set; `pending` / `confirmed` ⇒ not set.
    - `total = subtotal + shipping + tax`.
  - Stripe ids are explicit, unique, format-checked columns (`stripe_checkout_session_id` `cs_…`, `stripe_payment_intent_id` `pi_…`).
  - A partial unique index allows one `pending` order per customer.
  - Checkout stock holds and releases are logged in `stock_adjustments`, with reasons `checkout_hold` / `checkout_release` and `order_id`.
- **Checkout (`src/app/(store)/checkout/`, `src/lib/orders.ts`, `src/lib/checkout.ts`, `src/lib/stripe.ts`):** prices, stock and totals only ever come from the database. `payment_status` comes only from Stripe: a signature-verified webhook, or `checkout.sessions.retrieve` on the server. Never from the browser, and reaching the success URL proves nothing.
  1. The `startCheckout` server action takes no form input. It reads the bag cookie and ends the customer's earlier pending checkout (`endPendingCheckout`: expire its Stripe session, then return its stock).
  2. It revalidates stock with uncached reads (`src/db/queries/checkout.ts`).
  3. It **holds stock and creates the `pending` order in one CTE statement** (`holdStockAndCreateOrder`). Prices are copied from `products` inside the statement, and a size going below zero fails `product_stock_quantity_non_negative`, which rolls back the whole statement.
  4. It creates a Stripe-hosted Checkout Session from the order's lines: inline `price_data`, `expires_at` ~31 min, idempotency key `checkout-<orderId>`, `client_reference_id` = order id. Then it redirects there.

  Paying changes no stock: `product_stock.quantity` is stock *available to sell*, and held units are already off it. Order transitions are single statements guarded by `status = 'pending'`, so repeating one does nothing:
  - `recordPayment` confirms only an exact amount and currency with a PaymentIntent; otherwise the order becomes `needs_review`.
  - `releaseOrder` flips the status and returns the stock in the same statement.

  The routes that drive them:
  - **Webhook** (`src/app/api/stripe/webhook/route.ts`): handles `checkout.session.completed` / `async_payment_succeeded` / `async_payment_failed` / `expired`. Other event types are acknowledged with 200 and not stored. For these four, it stores the event id first, skips events already processed, and returns 500 on errors so Stripe retries.
  - **Cancel** (`/checkout/cancel?order=`, Stripe's `cancel_url`): ends the owner's pending checkout right away.
  - **Success** (`/checkout/success`, for the owner only) and **reconcile** (`/api/cron/reconcile-orders`): call the same `syncCheckoutSession`.

  Stock is returned only after Stripe says the session expired or we expired it ourselves. Route handlers expire cached catalog reads with `expireCatalog` (`revalidateTag(tag, { expire: 0 })`), because `updateTag` works only in server actions.

  No tax (no Stripe Tax registration yet), US shipping only, and no `payment_method_types` (payment methods are set in the Stripe Dashboard).
- **Styling:** Tailwind v4 via the `@tailwindcss/turbopack` loader configured in `next.config.ts` (no `tailwind.config` / PostCSS config). Theme tokens are defined with `@theme inline` in `src/app/globals.css`; Geist fonts are exposed as CSS variables from `src/app/layout.tsx`.
