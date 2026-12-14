/**
 * Makes an existing account an admin: `npm run admin:grant -- someone@example.com`.
 *
 * Run by an operator, locally, after the person has signed up. Email addresses
 * are not verified, so admin access is never granted automatically by email;
 * only this script (or a manual UPDATE) sets the role. Runs under tsx outside
 * Next.js, so it builds its own client rather than importing ./index
 * (which is server-only).
 */
import { loadEnvConfig } from "@next/env";
import { neon } from "@neondatabase/serverless";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { user } from "./schema";

loadEnvConfig(process.cwd());

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run admin:grant -- <email>");
  process.exit(1);
}

const db = drizzle({ client: neon(url) });

async function main(email: string) {
  const rows = await db
    .update(user)
    .set({ role: "admin" })
    .where(eq(user.email, email))
    .returning({ id: user.id, email: user.email });

  if (rows.length === 0) {
    console.error(`No account with email ${email}. Sign up on the site first.`);
    process.exit(1);
  }
  console.log(`${rows[0].email} (${rows[0].id}) is now an admin.`);
}

main(email).catch((error) => {
  console.error(error);
  process.exit(1);
});
