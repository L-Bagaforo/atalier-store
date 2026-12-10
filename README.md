# Atelier Store

Next.js (App Router) + TypeScript + Tailwind CSS v4 + Better Auth + Drizzle ORM + Neon Postgres.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL and BETTER_AUTH_SECRET
npm run dev
```

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` / `typecheck` | ESLint / `tsc --noEmit` |
| `npm run auth:generate` | Generate Better Auth tables into `src/db/schema/auth.ts` |
| `npm run db:generate` | Create SQL migrations from `src/db/schema` into `drizzle/` |
| `npm run db:migrate` | Apply migrations to the database |
| `npm run db:push` | Push schema directly (prototyping) |
| `npm run db:studio` | Open Drizzle Studio |

## Layout

```
src/
  app/api/auth/[...all]/route.ts  Better Auth route handler
  db/index.ts                     Drizzle client (Neon HTTP driver)
  db/schema/                      Drizzle table definitions
  lib/auth.ts                     Better Auth server instance
  lib/auth-client.ts              Better Auth React client
drizzle.config.ts                 drizzle-kit config
```
