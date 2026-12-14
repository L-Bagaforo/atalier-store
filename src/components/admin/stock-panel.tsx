"use client";

import { useActionState } from "react";
import { addSize, adjustStock, removeSize, type StockFormState } from "@/app/admin/products/actions";
import { ADJUSTMENT_REASONS, REASON_LABELS } from "@/lib/admin-catalog";
import { stockStatus } from "@/lib/products";
import { FormNotice, SubmitButton } from "./form-parts";
import { StockCount } from "./status-badge";

const idle: StockFormState = { status: "idle" };

type SizeRow = { id: number; size: string; quantity: number };

/**
 * Stock per size. Changes are relative ("+5", "-2") and logged with a reason,
 * so two admins (or, later, an order) changing the same size never overwrite
 * each other.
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

function StockRow({ productId, row }: { productId: number; row: SizeRow }) {
  const [state, formAction] = useActionState(adjustStock, idle);
  const [removeState, removeAction] = useActionState(removeSize, idle);
  const errors = state.status === "error" ? state.fieldErrors : {};
  const values = state.status === "error" ? state.values : undefined;
  const prefix = `stock-${row.id}`;

  return (
    <li className="grid gap-4 border-b py-5 lg:grid-cols-[9rem_1fr] lg:items-start">
      <div className="flex items-center justify-between gap-4 lg:flex-col lg:items-start lg:gap-1">
        <p className="text-body">{row.size}</p>
        <StockCount
          count={row.quantity}
          status={stockStatus(row.quantity)}
          label={row.quantity === 1 ? "1 unit" : `${row.quantity} units`}
        />
      </div>

      <div className="flex flex-col gap-3">
        <form action={formAction} noValidate className="grid gap-3 sm:grid-cols-[7rem_11rem_1fr_auto]">
          <input type="hidden" name="productId" value={productId} />
          <input type="hidden" name="stockId" value={row.id} />
          <label className="sr-only" htmlFor={`${prefix}-delta`}>
            Change for {row.size}
          </label>
          <input
            id={`${prefix}-delta`}
            name="delta"
            inputMode="numeric"
            placeholder="+5 or -2"
            defaultValue={values?.delta}
            aria-invalid={Boolean(errors.delta)}
            aria-describedby={errors.delta ? `${prefix}-error` : undefined}
            className="field"
          />
          <label className="sr-only" htmlFor={`${prefix}-reason`}>
            Reason
          </label>
          <select
            id={`${prefix}-reason`}
            name="reason"
            defaultValue={values?.reason || "restock"}
            aria-invalid={Boolean(errors.reason)}
            className="field field-select"
          >
            {ADJUSTMENT_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {REASON_LABELS[reason]}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor={`${prefix}-note`}>
            Note
          </label>
          <input
            id={`${prefix}-note`}
            name="note"
            placeholder="Note (optional)"
            maxLength={200}
            defaultValue={values?.note}
            className="field"
          />
          <SubmitButton pendingLabel="Saving…" className="btn btn-secondary">
            Apply
          </SubmitButton>
        </form>

        {errors.delta || errors.reason ? (
          <p id={`${prefix}-error`} className="text-caption text-error">
            {errors.delta ?? errors.reason}
          </p>
        ) : null}
        {state.status === "success" ? <p className="text-caption text-success">{state.message}</p> : null}

        {row.quantity === 0 ? (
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
