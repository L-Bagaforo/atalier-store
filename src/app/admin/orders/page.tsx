import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminSkeleton } from "@/components/admin/admin-skeleton";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/admin/order-status-badge";
import { listAdminOrders } from "@/db/queries/admin-orders";
import { requireAdmin } from "@/lib/admin";
import { formatPrice } from "@/lib/products";

export const metadata: Metadata = { title: "Orders" };

const timeFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export default function AdminOrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Orders searchParams={searchParams} />
    </Suspense>
  );
}

async function Orders({ searchParams }: Pick<PageProps<"/admin/orders">, "searchParams">) {
  await requireAdmin("/admin/orders");
  const query = await searchParams;
  const status = ORDER_STATUSES.find((value) => value === query.status);
  const rows = await listAdminOrders(status);

  return (
    <>
      <AdminPageHeader eyebrow="Sales" title="Orders" />

      <nav aria-label="Filter by status" className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-caption">
        <Link href="/admin/orders" className={status ? "link-muted" : "link"} aria-current={status ? undefined : "page"}>
          All
        </Link>
        {ORDER_STATUSES.map((value) => (
          <Link
            key={value}
            href={`/admin/orders?status=${value}`}
            className={status === value ? "link" : "link-muted"}
            aria-current={status === value ? "page" : undefined}
          >
            {ORDER_STATUS_LABELS[value]}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="py-section-sm text-center text-body text-muted">No orders here yet.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left">
            <thead>
              <tr className="border-b">
                <th scope="col" className="eyebrow py-3 pr-4 font-medium text-muted">
                  Order
                </th>
                <th scope="col" className="eyebrow py-3 pr-4 font-medium text-muted">
                  Customer
                </th>
                <th scope="col" className="eyebrow py-3 pr-4 text-right font-medium text-muted">
                  Total
                </th>
                <th scope="col" className="eyebrow py-3 font-medium text-muted">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b">
                  <td className="py-4 pr-4">
                    <Link href={`/admin/orders/${row.id}`} className="link-reveal text-caption font-mono">
                      {row.id.slice(0, 8).toUpperCase()}
                    </Link>
                    <p className="text-micro text-muted">{timeFormat.format(row.createdAt)}</p>
                  </td>
                  <td className="py-4 pr-4 text-caption">
                    {row.email ?? row.customer}
                    <p className="text-micro text-muted">
                      {row.pieces} {row.pieces === 1 ? "piece" : "pieces"}
                    </p>
                  </td>
                  <td className="py-4 pr-4 text-right text-caption tabular-nums">
                    {formatPrice(row.totalCents / 100)}
                  </td>
                  <td className="py-4">
                    <div className="flex flex-col gap-1">
                      <OrderStatusBadge status={row.status} />
                      <PaymentStatusBadge status={row.paymentStatus} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-caption text-muted">
            Payment status comes from Stripe. Refunds are made in the Stripe Dashboard.
          </p>
        </div>
      )}
    </>
  );
}
