import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminSkeleton } from "@/components/admin/admin-skeleton";
import { FormNotice } from "@/components/admin/form-parts";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/admin/order-status-badge";
import { getAdminOrder } from "@/db/queries/admin-orders";
import { requireAdmin } from "@/lib/admin";
import { formatPrice } from "@/lib/products";

export const metadata: Metadata = { title: "Order" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const timeFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});

const money = (cents: number) => formatPrice(cents / 100);

export default function AdminOrderPage(props: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <OrderDetail {...props} />
    </Suspense>
  );
}

function stripeDashboardUrl(paymentIntentId: string) {
  const test = /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "");
  return `https://dashboard.stripe.com/${test ? "test/" : ""}payments/${paymentIntentId}`;
}

async function OrderDetail({ params }: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  await requireAdmin(`/admin/orders/${id}`);
  if (!UUID.test(id)) notFound();
  const order = await getAdminOrder(id);
  if (!order) notFound();

  const facts: [string, string | null][] = [
    ["Customer", `${order.user.name} · ${order.user.email}`],
    ["Receipt email", order.email],
    ["Created", timeFormat.format(order.createdAt)],
    ["Paid", order.paidAt ? timeFormat.format(order.paidAt) : null],
    [
      "Amount Stripe collected",
      order.amountPaidCents === null ? null : `${money(order.amountPaidCents)} ${order.currency.toUpperCase()}`,
    ],
    ["Stock held until", order.status === "pending" ? timeFormat.format(order.reservedUntil) : null],
    ["Stock returned", order.stockReleasedAt ? timeFormat.format(order.stockReleasedAt) : null],
    ["Checkout session", order.stripeCheckoutSessionId],
    ["Payment intent", order.stripePaymentIntentId],
  ];
  const address = order.shipping
    ? [
        order.shipping.name,
        order.shipping.address.line1,
        order.shipping.address.line2,
        [order.shipping.address.city, order.shipping.address.state, order.shipping.address.postalCode]
          .filter(Boolean)
          .join(", "),
        order.shipping.address.country,
      ].filter(Boolean)
    : [];

  return (
    <>
      <AdminPageHeader
        eyebrow="Order"
        title={order.id.slice(0, 8).toUpperCase()}
        back={{ href: "/admin/orders", label: "Orders" }}
        actions={
          order.stripePaymentIntentId ? (
            <a
              href={stripeDashboardUrl(order.stripePaymentIntentId)}
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost btn-sm"
            >
              View in Stripe
            </a>
          ) : null
        }
      >
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
          <OrderStatusBadge status={order.status} />
          <PaymentStatusBadge status={order.paymentStatus} />
        </div>
      </AdminPageHeader>

      {order.status === "needs_review" ? (
        <div className="mt-6">
          <FormNotice tone="error">
            {order.stockReleasedAt
              ? "Stripe collected payment after this checkout had ended and its stock was returned. Refund the customer in Stripe, or fulfil it by hand if the stock is still there."
              : "Stripe collected a different amount or currency than this order's total. Its stock is still held. Check the payment in Stripe before fulfilling or refunding."}
          </FormNotice>
        </div>
      ) : null}

      <div className="mt-8 grid gap-12 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <section aria-labelledby="items-heading">
          <h2 id="items-heading" className="eyebrow mb-4 text-muted">
            Items
          </h2>
          <ul className="border-t">
            {order.items.map((item) => (
              <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b py-4 text-caption">
                <p>
                  {item.productName} · {item.size}
                </p>
                <p className="text-right tabular-nums">{money(item.unitPriceCents * item.quantity)}</p>
                <p className="text-muted">
                  {item.sku} · {item.color} · {item.quantity} × {money(item.unitPriceCents)}
                </p>
              </li>
            ))}
          </ul>
          <dl className="mt-4 flex flex-col gap-2 text-caption">
            <div className="flex justify-between gap-4">
              <dt className="eyebrow">Total</dt>
              <dd className="tabular-nums">
                {money(order.totalCents)} {order.currency.toUpperCase()}
              </dd>
            </div>
          </dl>
        </section>

        <aside className="flex flex-col gap-8">
          <dl className="flex flex-col gap-3 text-caption">
            {facts
              .filter((fact): fact is [string, string] => Boolean(fact[1]))
              .map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted">{label}</dt>
                  <dd className="break-all">{value}</dd>
                </div>
              ))}
          </dl>
          {address.length > 0 ? (
            <div className="text-caption">
              <p className="eyebrow mb-2 text-muted">Ship to</p>
              <address className="not-italic">
                {address.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </address>
            </div>
          ) : null}
        </aside>
      </div>
    </>
  );
}
