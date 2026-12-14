"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

/** Ends the session (nextCookies() clears the cookie) and returns home. */
export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}
