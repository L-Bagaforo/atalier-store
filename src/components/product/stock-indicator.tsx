import type { StockStatus } from "@/lib/products";

const dotStyles: Record<StockStatus, string> = {
  in_stock: "bg-success",
  low_stock: "bg-sale",
  out_of_stock: "border border-subtle",
};

const shortLabels: Record<StockStatus, string> = {
  in_stock: "In stock",
  low_stock: "Low stock",
  out_of_stock: "Sold out",
};

/** Small uppercase dot + label, for lists such as search results. */
export function StockBadge({ status, className = "" }: { status: StockStatus; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-micro uppercase ${status === "out_of_stock" ? "text-muted" : ""} ${className}`}
    >
      <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${dotStyles[status]}`} />
      {shortLabels[status]}
    </span>
  );
}

/** Dot + label. `detail` adds context such as the selected size. */
export function StockIndicator({
  status,
  count,
  detail,
}: {
  status: StockStatus;
  count: number;
  detail?: string;
}) {
  const label =
    status === "in_stock"
      ? "In stock"
      : status === "low_stock"
        ? `Low stock: only ${count} left`
        : "Sold out";

  return (
    <p className={`flex items-center gap-2 text-caption ${status === "out_of_stock" ? "text-muted" : ""}`}>
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dotStyles[status]}`} />
      <span>
        {label}
        {detail ? <span className="text-muted"> · {detail}</span> : null}
      </span>
    </p>
  );
}
