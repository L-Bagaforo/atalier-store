import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCustomerPendingOrder } from "@/db/queries/checkout";
import { expireCatalog } from "@/lib/admin-cache";
import { auth } from "@/lib/auth";
import { endPendingCheckout } from "@/lib/checkout";
import { isOrderId } from "@/lib/orders";
import { signInHref } from "@/lib/sign-up";

/**
 * Stripe's `cancel_url`: the customer left Stripe Checkout without paying.
 * Ends that checkout now (Stripe session expired first, so it can't be paid
 * any more), returns the held stock and goes back to the bag, whose cookie
 * still has the pieces.
 *
 * Only the signed-in owner of a pending order can cancel it. Anything else
 * (another customer's order, an order that already ended) just returns to the
 * bag; an abandoned checkout then ends when its Stripe session expires.
 */
export async function GET(request: Request) {
  const orderId = new URL(request.url).searchParams.get("order");
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect(signInHref("/bag"));

  const order = isOrderId(orderId) ? await getCustomerPendingOrder(orderId, session.user.id) : undefined;
  if (order) {
    const result = await endPendingCheckout(order);
    if (result.state === "completed") {
      // They paid in another tab after all: show that order instead.
      redirect(`/checkout/success?session_id=${encodeURIComponent(result.sessionId)}`);
    }
    if (result.state === "ended") expireCatalog(result.productSlugs);
  }
  redirect("/bag?checkout=cancelled");
}
