import type { Metadata } from "next";
import { headers } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { ClearPurchased } from "@/components/checkout/clear-purchased";
import { type CustomerOrder, getCustomerOrderBySession } from "@/db/queries/checkout";
import { auth } from "@/lib/auth";
import { bagLineKey } from "@/lib/bag";
import { syncCheckoutSession } from "@/lib/orders";
import { formatPrice } from "@/lib/products";
import { signInHref } from "@/lib/sign-up";
import { stripe } from "@/lib/stripe";

export const metadata: Metadata = {
  title: "Order confirmation",
  robots: { index: false },
};

export default function CheckoutSuccessPage({ searchParams }: PageProps<"/checkout/success">) {
  return (
    <div className="layout-content pt-8 pb-section lg:pt-12">
      <Suspense fallback={<ConfirmationSkeleton />}>
        <Confirmation searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const money = (cents: number) => formatPrice(cents / 100);

/**
 * Stripe's `success_url`. Reaching this page proves nothing: anyone can type
 * the URL. It only names a session; the order is looked up for the signed-in
 * customer who owns it, and shown as the database has it.
 *
 * If the order is still pending (the webhook hasn't arrived yet), the page
 * reads the session from Stripe's API on the server and applies it the same
 * way the webhook does. An order becomes confirmed only if Stripe itself says
 * the session is complete and paid, in full.
 */
async function Confirmation({ searchParams }: Pick<PageProps<"/checkout/success">, "searchParams">) {
  const query = await searchParams;
  const sessionId = typeof query.session_id === "string" ? query.session_id : null;
  if (!sessionId || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) notFound();

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect(signInHref(`/checkout/success?session_id=${sessionId}`));

  let order = await getCustomerOrderBySession(sessionId, session.user.id);
  if (!order) notFound();

  if (order.status === "pending") {
    // The webhook may not have arrived yet. Ask Stripe directly.
    try {
      await syncCheckoutSession(await stripe.checkout.sessions.retrieve(sessionId));
      order = (await getCustomerOrderBySession(sessionId, session.user.id)) ?? order;
    } catch (error) {
      console.error(`Checking session ${sessionId} with Stripe failed`, error);
    }
  }

  return <OrderStatusView order={order} sessionId={sessionId} />;
}

function OrderStatusView({ order, sessionId }: { order: CustomerOrder; sessionId: string }) {
  const reference = order.id.slice(0, 8).toUpperCase();

  const checkAgain = (
    <Link href={`/checkout/success?session_id=${encodeURIComponent(sessionId)}`} className="btn">
      Check again
    </Link>
  );

  if (order.status === "pending" && order.paymentStatus === "processing") {
    return (
      <Message eyebrow={`Order ${reference}`} title="Your payment is processing">
        <p>
          Your payment method takes a little longer to confirm. Your pieces are reserved, and we&rsquo;ll confirm
          the order as soon as Stripe tells us the payment went through.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-2">{checkAgain}</div>
      </Message>
    );
  }

  if (order.status === "pending") {
    return (
      <Message eyebrow={`Order ${reference}`} title="Confirming your payment">
        <p>
          We haven&rsquo;t had confirmation from Stripe yet. This usually takes a few seconds. If you didn&rsquo;t
          finish paying, nothing has been charged.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {checkAgain}
          <Link href="/bag" className="btn btn-secondary">
            Return to your bag
          </Link>
        </div>
      </Message>
    );
  }

  if (order.status === "expired" || order.status === "cancelled") {
    return (
      <Message
        eyebrow={`Order ${reference}`}
        title={order.paymentStatus === "failed" ? "Your payment didn't go through" : "This checkout has ended"}
      >
        <p>Nothing was charged. Your pieces are back in stock and still in your bag.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          <Link href="/bag" className="btn">
            Return to your bag
          </Link>
        </div>
      </Message>
    );
  }

  // confirmed, or needs_review (Stripe has a payment; we're checking it).
  return (
    <>
      <ClearPurchased keys={order.items.map((item) => bagLineKey({ slug: item.productSlug, size: item.size }))} />
      <header className="mt-6 mb-8 border-b pb-6 lg:mb-12">
        <p className="eyebrow mb-3 text-muted">Order {reference}</p>
        <h1 className="text-heading">Thank you for your order</h1>
        <p className="mt-3 text-body text-muted">
          {order.status === "confirmed"
            ? `Your payment is confirmed. A receipt is on its way${order.email ? ` to ${order.email}` : ""}.`
            : "We've received your payment and are reviewing the order. We'll be in touch shortly."}
        </p>
      </header>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-12">
        <ul className="border-t">
          {order.items.map((item) => (
            <li key={item.id} className="grid grid-cols-[5rem_minmax(0,1fr)_auto] gap-x-4 border-b py-5">
              <div className="media-well aspect-product">
                {item.image ? <Image src={item.image.src} alt={item.image.alt} fill sizes="5rem" /> : null}
              </div>
              <div className="flex min-w-0 flex-col gap-1 text-caption">
                <p>{item.productName}</p>
                <p className="text-muted">
                  {item.color}
                  {item.size === "One size" ? "" : ` · Size ${item.size}`} · Qty {item.quantity}
                </p>
              </div>
              <p className="price">{money(item.unitPriceCents * item.quantity)}</p>
            </li>
          ))}
        </ul>

        <aside className="mt-8 flex flex-col gap-6 lg:mt-0 lg:border lg:p-6">
          <dl className="flex flex-col gap-2 text-caption">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Subtotal</dt>
              <dd className="price">{money(order.subtotalCents)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Shipping</dt>
              <dd>Complimentary</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t pt-4">
              <dt className="eyebrow">Total paid</dt>
              <dd className="price text-lead">{money(order.totalCents)}</dd>
            </div>
          </dl>
          {order.shipping ? (
            <div className="text-caption">
              <p className="eyebrow mb-2 text-muted">Shipping to</p>
              <address className="not-italic">
                {[
                  order.shipping.name,
                  order.shipping.address.line1,
                  order.shipping.address.line2,
                  [order.shipping.address.city, order.shipping.address.state, order.shipping.address.postalCode]
                    .filter(Boolean)
                    .join(", "),
                ]
                  .filter(Boolean)
                  .map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
              </address>
            </div>
          ) : null}
          <Link href="/new-in" className="btn btn-secondary w-full">
            Continue shopping
          </Link>
        </aside>
      </div>
    </>
  );
}

function Message({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center py-section-sm text-center">
      <p className="eyebrow mb-3 text-muted">{eyebrow}</p>
      <h1 className="text-heading">{title}</h1>
      <div className="mt-4 max-w-md text-body text-muted">{children}</div>
    </div>
  );
}

function ConfirmationSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your order" className="mt-6 border-b pb-6">
      <div className="h-3 w-24 animate-pulse bg-surface" />
      <div className="mt-3 h-10 w-72 animate-pulse bg-surface" />
    </div>
  );
}
