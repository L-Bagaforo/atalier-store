import "server-only";

import type Stripe from "stripe";
import { releaseOrder, syncCheckoutSession } from "@/lib/orders";
import { stripe } from "@/lib/stripe";

/** A checkout whose session id was never saved is treated as abandoned after this long. */
const UNSAVED_SESSION_GRACE_MS = 2 * 60 * 1000;

export type EndCheckoutResult =
  /** Stock returned (or there was nothing left to return). */
  | { state: "ended"; productSlugs: string[] }
  /** The customer already completed this checkout: show its confirmation, don't cancel. */
  | { state: "completed"; sessionId: string }
  /** Can't tell yet (its session is still being created): try again shortly. */
  | { state: "busy" };

/**
 * Ends a pending checkout early: the customer cancelled on Stripe, or started
 * a new checkout. Expires its Stripe session first, so it can no longer be
 * paid, and only then returns the held stock. If Stripe says the session was
 * completed in the meantime, nothing is cancelled.
 *
 * The caller expires the cached catalog reads for `productSlugs`.
 */
export async function endPendingCheckout(order: {
  id: string;
  stripeCheckoutSessionId: string | null;
  createdAt: Date;
}): Promise<EndCheckoutResult> {
  if (!order.stripeCheckoutSessionId) {
    // Another request may be creating its session right now (a double
    // submit). Older than that, it never reached Stripe.
    if (Date.now() - order.createdAt.getTime() < UNSAVED_SESSION_GRACE_MS) return { state: "busy" };
    const { productSlugs } = await releaseOrder(order.id, "cancelled");
    return { state: "ended", productSlugs };
  }

  const sessionId = order.stripeCheckoutSessionId;
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.status === "open") session = await stripe.checkout.sessions.expire(sessionId);
  } catch (error) {
    // Expiring fails if the session completed in the meantime; read it again.
    console.error(`Ending checkout session ${sessionId} failed`, error);
    session = await stripe.checkout.sessions.retrieve(sessionId);
  }

  if (session.status === "complete") {
    // Paid, or a delayed payment is processing. Record what Stripe says.
    await syncCheckoutSession(session);
    return { state: "completed", sessionId };
  }
  if (session.status === "expired") {
    // The checkout.session.expired webhook that follows finds the order
    // closed and does nothing.
    const { productSlugs } = await releaseOrder(order.id, "cancelled");
    return { state: "ended", productSlugs };
  }
  return { state: "busy" };
}
