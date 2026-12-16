import { eq, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { db } from "@/db";
import { stripeEvents } from "@/db/schema";
import { expireCatalog } from "@/lib/admin-cache";
import { failCheckoutSession, orderIdFromSession, type SyncResult, syncCheckoutSession } from "@/lib/orders";
import { stripe, webhookSecret } from "@/lib/stripe";

/**
 * The Checkout Session events our checkout flow acts on. Subscribe the Stripe
 * endpoint to exactly these. The async_payment pair only fires for delayed
 * payment methods (off in the Dashboard today) but must be handled if one is
 * ever turned on, since `completed` then arrives unpaid.
 */
const HANDLED_EVENTS = new Set<Stripe.Event.Type>([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "checkout.session.expired",
]);

/**
 * Stripe webhook: the source of truth for order payment status.
 *
 * - The signature is verified against the raw body before anything is read.
 * - Event types outside HANDLED_EVENTS are acknowledged and not stored.
 * - Each handled event id is stored; an event already processed is
 *   acknowledged and skipped. A copy that arrives while the first is still
 *   running is harmless too, because every order change is guarded by the
 *   order's status.
 * - Any error returns 500 and leaves the event unprocessed, so Stripe retries.
 */
export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const body = await request.text();
  if (!signature) return new Response("Missing signature", { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret());
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  // Not an event our checkout acts on: acknowledge it so Stripe stops resending.
  if (!HANDLED_EVENTS.has(event.type)) return Response.json({ received: true, ignored: true });
  const session = event.data.object as Stripe.Checkout.Session;

  let result: SyncResult;
  try {
    // Record the event, then skip it if an earlier delivery already handled it.
    await db
      .insert(stripeEvents)
      .values({ id: event.id, type: event.type, orderId: orderIdFromSession(session) })
      .onConflictDoNothing({ target: stripeEvents.id });
    const [stored] = await db
      .select({ processedAt: stripeEvents.processedAt })
      .from(stripeEvents)
      .where(eq(stripeEvents.id, event.id));
    if (stored?.processedAt) return Response.json({ received: true, duplicate: true });

    // Payment state is read only from this signature-verified session.
    result =
      event.type === "checkout.session.async_payment_failed"
        ? await failCheckoutSession(session)
        : await syncCheckoutSession(session);
  } catch (error) {
    console.error(`Stripe event ${event.id} (${event.type}) failed`, error);
    return new Response("Processing failed", { status: 500 });
  }

  if (result.outcome === "unknown_order") {
    console.warn(`Stripe event ${event.id} (${event.type}) is for no known order; acknowledged.`);
  }
  if (result.outcome === "released") expireCatalog(result.productSlugs);

  await db.update(stripeEvents).set({ processedAt: sql`now()` }).where(eq(stripeEvents.id, event.id));
  return Response.json({ received: true });
}
