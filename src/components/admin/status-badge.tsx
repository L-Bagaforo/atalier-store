import { type CatalogStatus, STATUS_LABELS } from "@/lib/admin-catalog";
import { type StockStatus } from "@/lib/products";

const statusDots: Record<CatalogStatus, string> = {
  active: "bg-success",
  draft: "border border-subtle",
  archived: "bg-subtle",
};

/** Dot + label, in the style of the storefront's StockIndicator. */
export function StatusBadge({ status }: { status: CatalogStatus }) {
  return (
    <span className={`inline-flex items-center gap-2 text-caption ${status === "active" ? "" : "text-muted"}`}>
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${statusDots[status]}`} />
      {STATUS_LABELS[status]}
    </span>
  );
}

const stockDots: Record<StockStatus, string> = {
  in_stock: "bg-success",
  low_stock: "bg-sale",
  out_of_stock: "border border-subtle",
};

/** Quantity with a stock dot; `status` follows the storefront's thresholds. */
export function StockCount({ count, status, label }: { count: number; status: StockStatus; label?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-caption tabular-nums ${count === 0 ? "text-muted" : ""}`}>
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${stockDots[status]}`} />
      {label ?? count}
    </span>
  );
}
