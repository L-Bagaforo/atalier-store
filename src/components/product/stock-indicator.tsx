import type { StockStatus } from "@/lib/products";

const dotStyles: Record<StockStatus, string> = {
  in_stock: "bg-success",
  low_stock: "bg-sale",
  out_of_stock: "border border-subtle",
};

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
