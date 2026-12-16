import type { OrderStatus, PaymentStatus } from "@/db/schema";

export const ORDER_STATUSES = ["pending", "confirmed", "needs_review", "expired", "cancelled"] as const;

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Checkout open",
  confirmed: "Confirmed",
  needs_review: "Needs review",
  expired: "Expired",
  cancelled: "Cancelled",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: "Unpaid",
  processing: "Payment processing",
  paid: "Paid",
  failed: "Payment failed",
};

const orderDots: Record<OrderStatus, string> = {
  pending: "border border-subtle",
  confirmed: "bg-success",
  needs_review: "bg-sale",
  expired: "bg-subtle",
  cancelled: "bg-subtle",
};

const paymentDots: Record<PaymentStatus, string> = {
  unpaid: "border border-subtle",
  processing: "border border-ink",
  paid: "bg-success",
  failed: "bg-error",
};

function Badge({ dot, label, strong }: { dot: string; label: string; strong: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 text-caption ${strong ? "" : "text-muted"}`}>
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

/** Where the order is in its life. */
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <Badge
      dot={orderDots[status]}
      label={ORDER_STATUS_LABELS[status]}
      strong={status === "confirmed" || status === "needs_review"}
    />
  );
}

/** The payment, as Stripe reported it. */
export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <Badge dot={paymentDots[status]} label={PAYMENT_STATUS_LABELS[status]} strong={status === "paid"} />;
}
