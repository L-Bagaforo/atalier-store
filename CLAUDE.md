# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Stack

Next.js 16 (App Router, Turbopack) + React 19 + TypeScript (strict) + Tailwind CSS v4 + Better Auth + Drizzle ORM on Neon Postgres. The storefront UI (homepage, product pages) reads its catalog (categories, products, per-size stock) from Postgres. Customers can sign up, sign in and out with email and password (unverified); the bag and wishlist live in cookies. Admins (Better Auth admin plugin role) get a protected `/admin` area. There are no orders or payments.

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

Environment: copy `.env.example` to `.env.local` and set `DATABASE_URL` (Neon pooled connection string; drizzle-kit uses `DATABASE_URL_UNPOOLED` instead when set), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`. `drizzle.config.ts` loads env via `@next/env`, so drizzle-kit reads `.env.local` the same way Next.js does. All `.env*` files except `.env.example` are gitignored.

## Architecture

- **Path alias:** `@/*` → `src/*`.
- **Database (`src/db/`):** `src/db/index.ts` exports a single `db` built with the Neon **HTTP** driver (`drizzle-orm/neon-http`) — stateless, no interactive transactions. It imports `server-only` and throws at import if `DATABASE_URL` is missing, so it must never be imported from client components. All tables live in `src/db/schema/` and must be re-exported from `src/db/schema/index.ts`; that barrel is what both drizzle-kit (`schema: "./src/db/schema"`) and the Drizzle client/Better Auth adapter consume.
- **Catalog (`src/db/schema/catalog.ts`):** `categories` 1─< `products` 1─< `product_stock`. Prices are stored as integer `price_cents`; images are a `jsonb` array of `{src, alt}` (first is primary, and each `src` must match the Unsplash patterns allowed in `next.config.ts`); stock is one row per product and size (`"One size"` for single-size items). Stock rows are not product variants: they have no SKU or price of their own. Products and categories have a `status` (`draft` | `active` | `archived`); nothing is hard-deleted. `stock_adjustments` is the audit log of admin stock changes.
- **Catalog reads (`src/db/queries/catalog.ts`):** server-only `"use cache"` functions (`cacheLife("minutes")`, tagged `"catalog"` and `product:<slug>`) that map rows to the `Product` type in `src/lib/products.ts`. That file holds only types and pure helpers because client components import it; never import `@/db` there. Editorial content (hero, nav, collections, category tile photos) stays in `src/lib/catalog.ts`. `generateStaticParams` for `/products/[slug]` reads the database, so `next build` needs `DATABASE_URL` and a seeded database with at least one active product (Cache Components requires at least one param). **Every storefront query must filter to live rows** (`isLive` / `isActiveCategory`: active product in an active category); the one exception is `getProductsBySlugs`, which still resolves saved bag/wishlist slugs but zeroes the stock of non-live products so they show as sold out.
- **Admin catalog:** admin reads live in `src/db/queries/admin-catalog.ts` and are deliberately **not** cached. Mutations are server actions in `src/app/admin/{products,categories}/actions.ts`: `requireAdmin()` → validate → write → `invalidateCatalog()` (`src/lib/admin-cache.ts`, which calls `updateTag`). Stock changes are relative (`quantity = quantity + delta`) single SQL statements that refuse to go below zero and insert the audit row in the same statement (CTE), since neon-http has no interactive transactions; raw-SQL `INSERT ... SELECT` parameters need explicit casts (`::int`, `::stock_adjustment_reason`). Slugs can only change while a row is a draft. Client-safe admin types/labels/helpers are in `src/lib/admin-catalog.ts`; shared admin UI is in `src/components/admin/`. Form fields use the `field` utility plus `field-select` / `field-textarea`.
- **Seeding:** `src/db/seed.ts` runs under tsx outside Next.js, so it creates its own Neon client and uses relative imports (not `@/db`, which is `server-only`).
- **Auth:** `src/lib/auth.ts` is the server-only Better Auth instance using the Drizzle adapter (`provider: "pg"`) over the same schema barrel. Sign-in methods/providers get added here. `nextCookies()` must remain the **last** plugin so cookies set in server actions are applied. `Session` type is inferred from `auth.$Infer.Session`. The catch-all route `src/app/api/auth/[...all]/route.ts` exposes it via `toNextJsHandler`. Client-side code uses `authClient` from `src/lib/auth-client.ts` (base URL from `NEXT_PUBLIC_APP_URL`).
- **Adding auth tables workflow:** configure `src/lib/auth.ts` → `npm run auth:generate` → add `export * from "./auth";` to `src/db/schema/index.ts` → `npm run db:generate` + `npm run db:migrate`. The CLI can't load the config while `src/lib/auth.ts` or `src/db/index.ts` import `server-only`; for small changes, add the columns the plugin's `schema.mjs` declares to `src/db/schema/auth.ts` by hand instead.
- **Routes:** storefront pages live in the `src/app/(store)` route group, whose layout draws the site header and footer; the root layout only holds `<html>`, fonts and global CSS. The root `not-found.tsx` draws the storefront chrome itself.
- **Admin:** the `admin()` plugin adds `user.role`/`user.banned`; roles are granted only by `npm run admin:grant` (never by email at sign-up, since addresses are unverified). `requireAdmin()` in `src/lib/admin.ts` redirects signed-out visitors to sign-in and 404s non-admins. **Every admin page (inside its own `<Suspense>`), server action and route handler must call it.** A check in `src/app/admin/layout.tsx` would not protect them: Next.js renders a page separately from its layout and sends it in the RSC payload regardless, and server actions are public endpoints. Sign-out is the `signOut` server action in `src/lib/auth-actions.ts`.
- **Styling:** Tailwind v4 via the `@tailwindcss/turbopack` loader configured in `next.config.ts` (no `tailwind.config` / PostCSS config). Theme tokens are defined with `@theme inline` in `src/app/globals.css`; Geist fonts are exposed as CSS variables from `src/app/layout.tsx`.
