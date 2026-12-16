import { timingSafeEqual } from "node:crypto";
import { getOverdueOrders } from "@/db/queries/checkout";
import { expireCatalog } from "@/lib/admin-cache";
import { releaseOrder, syncCheckoutSession } from "@/lib/orders";
import { stripe } from "@/lib/stripe";

/** How long after its hold ends a pending order waits for Stripe's webhook before we ask. */
const GRACE_MS = 10 * 60 * 1000;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Safety net for missed webhooks, run on a schedule (every 15 minutes) with
 * `Authorization: Bearer $CRON_SECRET`. For pending orders whose hold ended
 * more than 10 minutes ago, asks Stripe for the session and applies what it
 * says. Stock is only returned when Stripe reports the session expired, never
 * on our clock alone, so a late payment can't lose its stock.
 */
export async function GET(request: Request) {
  if (!authorized(request)) return new Response("Unauthorized", { status: 401 });

  const overdue = await getOverdueOrders(new Date(Date.now() - GRACE_MS));
  const summary = { checked: overdue.length, confirmed: 0, needsReview: 0, released: 0, unchanged: 0, errors: 0 };
  const releasedSlugs: string[] = [];

  for (const order of overdue) {
    try {
      if (!order.stripeCheckoutSessionId) {
        // Never reached Stripe (the server stopped before saving the session).
        const { released, productSlugs } = await releaseOrder(order.id, "cancelled");
        if (released) {
          summary.released++;
          releasedSlugs.push(...productSlugs);
        } else summary.unchanged++;
        continue;
      }
      const session = await stripe.checkout.sessions.retrieve(order.stripeCheckoutSessionId);
      const result = await syncCheckoutSession(session);
      if (result.outcome === "confirmed") summary.confirmed++;
      else if (result.outcome === "needs_review") summary.needsReview++;
      else if (result.outcome === "released") {
        summary.released++;
        releasedSlugs.push(...result.productSlugs);
      } else summary.unchanged++;
    } catch (error) {
      summary.errors++;
      console.error(`Reconciling order ${order.id} failed`, error);
    }
  }

  if (summary.released > 0) expireCatalog(releasedSlugs);
  return Response.json(summary);
}
