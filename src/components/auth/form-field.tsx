export type FieldInputProps = {
  id: string;
  name: string;
  required: true;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
  className: string;
};

/**
 * Account form field: label row (with an optional action such as Show), the
 * input, then an error or hint. `idPrefix` keeps ids unique per form.
 */
export function FormField({
  idPrefix,
  name,
  label,
  error,
  hint,
  action,
  children,
}: {
  idPrefix: string;
  name: string;
  label: string;
  error?: string;
  hint?: string;
  action?: React.ReactNode;
  children: (props: FieldInputProps) => React.ReactNode;
}) {
  const id = `${idPrefix}-${name}`;
  const noteId = error || hint ? `${id}-note` : undefined;

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="eyebrow">
          {label}
        </label>
        {action}
      </div>
      {children({
        id,
        name,
        required: true,
        "aria-invalid": Boolean(error),
        "aria-describedby": noteId,
        className: "field",
      })}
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

/** Form-level error, e.g. wrong credentials or a server failure. */
export function FormAlert({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="border-l-2 border-error bg-surface px-4 py-3 text-caption text-error">
      {children}
    </p>
  );
}

/** Show/Hide toggle placed in a password field's label row. */
export function PasswordToggle({
  shown,
  onToggle,
  controls,
}: {
  shown: boolean;
  onToggle: () => void;
  controls: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={shown}
      aria-controls={controls}
      className="link-muted text-caption"
    >
      {shown ? "Hide" : "Show"}
    </button>
  );
}
