import "server-only";

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";

import { db } from "@/db";
import * as schema from "@/db/schema";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  // Sign-in methods (email/password, social providers, etc.) are configured here later.
  // nextCookies must stay last so cookies set in server actions are applied.
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
