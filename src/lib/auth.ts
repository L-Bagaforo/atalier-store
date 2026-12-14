import "server-only";

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins/admin";

import { db } from "@/db";
import * as schema from "@/db/schema";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  // No email sender is configured yet, so addresses are not verified.
  emailAndPassword: { enabled: true },
  plugins: [
    // Adds user.role and user.banned. Roles are granted with `npm run admin:grant`;
    // users can't set them at sign-up. See requireAdmin in src/lib/admin.ts.
    admin(),
    // nextCookies must stay last so cookies set in server actions are applied.
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
