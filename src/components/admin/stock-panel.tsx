"use client";

import { useActionState, useState } from "react";
import { addSize, removeSize, setStock, type StockFormState } from "@/app/admin/products/actions";
import { MinusIcon, PlusIcon } from "@/components/icons";
import { ADJUSTMENT_REASONS, type AdjustmentReason, REASON_LABELS } from "@/lib/admin-catalog";
import { stockStatus } from "@/lib/products";
import { FormNotice, SubmitButton } from "./form-parts";
import { StockCount } from "./status-badge";

const idle: StockFormState = { status: "idle" };
const MAX_STOCK = 100_000;

/** `quantity` is what can still be sold; `held` is taken by checkouts in progress. */
type SizeRow = { id: number; size: string; quantity: number; held: number };

/**
 * Stock per size. The admin enters the count available to sell (or nudges it
 * with − / +); units held by checkouts in progress are already taken off it and
 * shown separately. The server saves it only if nobody (and no checkout)
 * changed the size in the meantime, and logs the difference with a reason.
 */
export function StockPanel({ productId, sizes }: { productId: number; sizes: SizeRow[] }) {
  return (
    <div>
      {sizes.length === 0 ? (
        <p className="border-l-2 border-ink bg-surface px-4 py-3 text-caption">
          No sizes yet. Add one below; a product needs at least one size before it can be published.
        </p>
      ) : (
        <ul className="border-t">
          {sizes.map((row) => (
            <StockRow key={row.id} productId={productId} row={row} />
          ))}
        </ul>
      )}
      <AddSizeForm productId={productId} />
    </div>
  );
}

function parseCount(value: string) {
  return /^\d+$/.test(value.trim()) ? Number(value.trim()) : null;
}

function StockRow({ productId, row }: { productId: number; row: SizeRow }) {
  const [state, formAction] = useActionState(setStock, idle);
  const [removeState, removeAction] = useActionState(removeSize, idle);
  const errors = state.status === "error" ? state.fieldErrors : {};
  const values = state.status === "error" ? state.values : undefined;
  const prefix = `stock-${row.id}`;

  // The count being edited. When the stored count changes (after a save, or a
  // refresh because someone else changed it), start again from the new value.
  const [draft, setDraft] = useState(values?.quantity || String(row.quantity));
  const [stored, setStored] = useState(row.quantity);
  // null = pick the reason from the direction of the change.
  const [chosenReason, setChosenReason] = useState<AdjustmentReason | null>(null);
  if (stored !== row.quantity) {
    setStored(row.quantity);
    setDraft(String(row.quantity));
    setChosenReason(null);
  }

  const target = parseCount(draft);
  const delta = target === null ? 0 : target - row.quantity;
  const changed = target !== null && delta !== 0;
  const reason: AdjustmentReason = chosenReason ?? (delta < 0 ? "correction" : "restock");
  const step = (by: number) => setDraft(String(Math.min(MAX_STOCK, Math.max(0, (target ?? row.quantity) + by))));

  const stepButton =
    "flex size-12 shrink-0 items-center justify-center transition-colors duration-(--duration-fast) ease-luxe enabled:hover:bg-surface disabled:cursor-not-allowed disabled:text-subtle";

  return (
    <li className="flex flex-col gap-4 border-b py-5">
      <div className="flex items-center justify-between gap-4">
        <p className="text-body">{row.size}</p>
        <StockCount
          count={row.quantity}
          status={stockStatus(row.quantity)}
          label={row.quantity === 1 ? "1 unit available" : `${row.quantity} units available`}
        />
      </div>
      {row.held > 0 ? (
        <p className="-mt-2 text-caption text-muted">
          Plus {row.held} held in {row.held === 1 ? "a checkout" : "checkouts"} in progress, not counted here.
          They come back if the checkout ends unpaid.
        </p>
      ) : null}

      <div className="flex flex-col gap-3">
        {/* Two groups that sit side by side when there's room and wrap in the narrow column. */}
        <form action={formAction} noValidate className="flex flex-wrap gap-3">
          <input type="hidden" name="productId" value={productId} />
          <input type="hidden" name="stockId" value={row.id} />
          <input type="hidden" name="expected" value={row.quantity} />

          <div className="flex min-w-0 flex-[1_1_18rem] gap-3">
            <div
              role="group"
              aria-label={`Stock for ${row.size}`}
              className={`inline-flex h-12 shrink-0 items-center border ${errors.quantity ? "border-error" : "border-line-strong"}`}
            >
              <button
                type="button"
                aria-label={`One fewer ${row.size}`}
                disabled={(target ?? row.quantity) <= 0}
                onClick={() => step(-1)}
                className={stepButton}
              >
                <MinusIcon width={16} height={16} />
              </button>
              <label className="sr-only" htmlFor={`${prefix}-quantity`}>
                New stock for {row.size}
              </label>
              <input
                id={`${prefix}-quantity`}
                name="quantity"
                inputMode="numeric"
                autoComplete="off"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onFocus={(event) => event.target.select()}
                aria-invalid={Boolean(errors.quantity)}
                aria-describedby={errors.quantity ? `${prefix}-error` : `${prefix}-delta`}
                className="h-full w-16 bg-transparent text-center text-body tabular-nums outline-none focus-visible:bg-surface"
              />
              <button
                type="button"
                aria-label={`One more ${row.size}`}
                disabled={(target ?? row.quantity) >= MAX_STOCK}
                onClick={() => step(1)}
                className={stepButton}
              >
                <PlusIcon width={16} height={16} />
              </button>
            </div>

            <label className="sr-only" htmlFor={`${prefix}-reason`}>
              Reason
            </label>
            <select
              id={`${prefix}-reason`}
              name="reason"
              value={reason}
              onChange={(event) => setChosenReason(event.target.value as AdjustmentReason)}
              aria-invalid={Boolean(errors.reason)}
              className="field field-select min-w-0 flex-1"
            >
              {ADJUSTMENT_REASONS.map((option) => (
                <option key={option} value={option}>
                  {REASON_LABELS[option]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex min-w-0 flex-[1_1_18rem] gap-3">
            <label className="sr-only" htmlFor={`${prefix}-note`}>
              Note
            </label>
            <input
              id={`${prefix}-note`}
              name="note"
              placeholder="Note (optional)"
              maxLength={200}
              defaultValue={values?.note}
              className="field min-w-0 flex-1"
            />
            <SubmitButton pendingLabel="Saving…" className="btn btn-secondary shrink-0" disabled={!changed}>
              Save
            </SubmitButton>
          </div>
        </form>

        <p id={`${prefix}-delta`} className="text-caption text-muted" aria-live="polite">
          {target === null
            ? "Enter a whole number, 0 or more."
            : changed
              ? `${row.quantity} → ${target} (${delta > 0 ? "+" : ""}${delta}). Not saved yet.`
              : null}
        </p>
        {errors.quantity || errors.reason ? (
          <p id={`${prefix}-error`} className="text-caption text-error">
            {errors.quantity ?? errors.reason}
          </p>
        ) : null}
        {state.status === "error" && state.message ? <FormNotice tone="error">{state.message}</FormNotice> : null}
        {state.status === "success" && !changed ? <p className="text-caption text-success">{state.message}</p> : null}

        {row.quantity === 0 && row.held === 0 ? (
          <form action={removeAction}>
            <input type="hidden" name="productId" value={productId} />
            <input type="hidden" name="stockId" value={row.id} />
            <SubmitButton pendingLabel="Removing…" className="link-muted text-caption">
              Remove size
            </SubmitButton>
          </form>
        ) : null}
        {removeState.status === "error" && removeState.message ? (
          <p className="text-caption text-error">{removeState.message}</p>
        ) : null}
      </div>
    </li>
  );
}

function AddSizeForm({ productId }: { productId: number }) {
  const [state, formAction] = useActionState(addSize, idle);
  const errors = state.status === "error" ? state.fieldErrors : {};
  const values = state.status === "error" ? state.values : undefined;

  return (
    <form action={formAction} noValidate className="mt-8 flex flex-col gap-3">
      <input type="hidden" name="productId" value={productId} />
      <p className="eyebrow">Add a size</p>
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem_auto]">
        <div>
          <label className="sr-only" htmlFor={`add-size-${productId}`}>
            Size
          </label>
          <input
            id={`add-size-${productId}`}
            name="size"
            placeholder="e.g. M, EU 39 or One size"
            maxLength={32}
            defaultValue={values?.size}
            aria-invalid={Boolean(errors.size)}
            className="field"
          />
        </div>
        <div>
          <label className="sr-only" htmlFor={`add-size-qty-${productId}`}>
            Starting quantity
          </label>
          <input
            id={`add-size-qty-${productId}`}
            name="quantity"
            inputMode="numeric"
            placeholder="Qty"
            defaultValue={values?.quantity}
            aria-invalid={Boolean(errors.quantity)}
            className="field"
          />
        </div>
        <SubmitButton pendingLabel="Adding…" className="btn btn-secondary">
          Add size
        </SubmitButton>
      </div>
      {errors.size || errors.quantity ? (
        <p className="text-caption text-error">{errors.size ?? errors.quantity}</p>
      ) : null}
      {state.status === "error" && state.message ? <FormNotice tone="error">{state.message}</FormNotice> : null}
      {state.status === "success" ? <p className="text-caption text-success">{state.message}</p> : null}
    </form>
  );
}
