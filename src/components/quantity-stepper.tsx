import { MinusIcon, PlusIcon } from "./icons";

/** − count + control. Buttons disable at the bounds. */
export function QuantityStepper({
  label,
  value,
  min = 1,
  max,
  disabled = false,
  onChange,
}: {
  /** Names the item, e.g. "Check wool blazer". */
  label: string;
  value: number;
  min?: number;
  max: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const button =
    "flex size-12 items-center justify-center transition-colors duration-(--duration-fast) ease-luxe enabled:hover:bg-surface disabled:cursor-not-allowed disabled:text-subtle";

  return (
    <div
      role="group"
      aria-label={`Quantity of ${label}`}
      className={`inline-flex h-12 items-center border ${disabled ? "border-line text-subtle" : "border-line-strong"}`}
    >
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className={button}
      >
        <MinusIcon width={16} height={16} />
      </button>
      <span className="w-8 text-center text-caption tabular-nums">{value}</span>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className={button}
      >
        <PlusIcon width={16} height={16} />
      </button>
    </div>
  );
}
