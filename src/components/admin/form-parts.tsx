"use client";

import { useFormStatus } from "react-dom";

export type AdminInputProps = {
  id: string;
  name: string;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
};

/**
 * Admin form field: eyebrow label, the control, then an error or hint. Same
 * layout as the account forms' FormField, but fields may be optional and the
 * control picks its own `field` classes.
 */
export function AdminField({
  idPrefix,
  name,
  label,
  error,
  hint,
  optional,
  className = "",
  children,
}: {
  idPrefix: string;
  name: string;
  label: string;
  error?: string;
  hint?: React.ReactNode;
  optional?: boolean;
  className?: string;
  children: (props: AdminInputProps) => React.ReactNode;
}) {
  const id = `${idPrefix}-${name}`;
  const noteId = error || hint ? `${id}-note` : undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 flex items-baseline gap-2">
        <span className="eyebrow">{label}</span>
        {optional ? <span className="text-caption text-muted">Optional</span> : null}
      </label>
      {children({ id, name, "aria-invalid": Boolean(error), "aria-describedby": noteId })}
      {error ? (
        <p id={noteId} className="mt-2 text-caption text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={noteId} className="mt-2 text-caption text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Form-level message after an admin action: an error alert or a quiet confirmation. */
export function FormNotice({ tone, children }: { tone: "error" | "success"; children: React.ReactNode }) {
  return tone === "error" ? (
    <p role="alert" className="border-l-2 border-error bg-surface px-4 py-3 text-caption text-error">
      {children}
    </p>
  ) : (
    <p role="status" className="border-l-2 border-success bg-surface px-4 py-3 text-caption">
      {children}
    </p>
  );
}

/** Submit button that disables itself and swaps its label while the form's action runs. */
export function SubmitButton({
  children,
  pendingLabel,
  className = "btn",
  name,
  value,
  disabled = false,
}: {
  children: React.ReactNode;
  pendingLabel: string;
  className?: string;
  name?: string;
  value?: string;
  disabled?: boolean;
}) {
  const { pending, data } = useFormStatus();
  // With several submit buttons in one form, only the one pressed shows progress.
  const pressed = pending && (name === undefined || data?.get(name) === value);
  return (
    <button type="submit" name={name} value={value} disabled={pending || disabled} className={className}>
      {pressed ? pendingLabel : children}
    </button>
  );
}
