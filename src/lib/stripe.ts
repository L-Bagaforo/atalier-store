import "server-only";

import Stripe from "stripe";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error("STRIPE_SECRET_KEY is not set");
}

/**
 * Server-only Stripe client. Use a restricted key (`rk_…`) with write access to
 * Checkout Sessions and read access to PaymentIntents. The API version is the
 * one this SDK release is built for; set the webhook endpoint to the same one.
 */
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2026-11-18.endive",
  appInfo: { name: "atelier-store" },
});

/** Tags our Checkout Sessions in the Dashboard. Fixed; the suffix is random once, not per call. */
export const CHECKOUT_INTEGRATION_ID = "atelier-bag-checkout-qkvmrdxa";

/** How long checkout holds stock. Stripe's shortest allowed session lifetime. */
export const CHECKOUT_HOLD_MINUTES = 30;

export function webhookSecret(): string {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new Error("STRIPE_WEBHOOK_SECRET is not set");
  return secret;
}

/** Absolute URL on this site, for Stripe redirects. */
export function appUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? process.env.BETTER_AUTH_URL;
  if (!base) throw new Error("NEXT_PUBLIC_APP_URL is not set");
  return new URL(path, base).toString();
}
