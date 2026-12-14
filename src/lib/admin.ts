import "server-only";

import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { signInHref } from "@/lib/sign-up";

/** The current session, read once per render pass. Request-time: call inside <Suspense>. */
const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

/**
 * Returns the session of a signed-in, unbanned admin. Otherwise redirects to
 * sign-in (signed out) or shows the 404 page (not an admin), so the admin area
 * doesn't advertise itself.
 *
 * Call it in EVERY admin page (inside <Suspense>), server action and route
 * handler. A layout check does not protect pages (they render separately and
 * still reach the RSC payload) or server actions (public POST endpoints).
 */
export async function requireAdmin(next = "/admin") {
  const session = await getSession();
  if (!session) redirect(signInHref(next));
  if (session.user.role !== "admin" || session.user.banned) notFound();
  return session;
}
