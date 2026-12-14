"use client";

import { useActionState } from "react";
import { type AdminFormState, type CatalogStatus } from "@/lib/admin-catalog";
import { FormNotice, SubmitButton } from "./form-parts";

type StatusAction = (
  previous: AdminFormState<"status">,
  formData: FormData,
) => Promise<AdminFormState<"status">>;

const transitions: Record<CatalogStatus, { to: CatalogStatus; label: string; pending: string; primary?: boolean }[]> = {
  draft: [
    { to: "active", label: "Publish", pending: "Publishing…", primary: true },
    { to: "archived", label: "Archive", pending: "Archiving…" },
  ],
  active: [
    { to: "draft", label: "Unpublish", pending: "Unpublishing…" },
    { to: "archived", label: "Archive", pending: "Archiving…" },
  ],
  archived: [
    { to: "active", label: "Restore", pending: "Restoring…", primary: true },
    { to: "draft", label: "Move to drafts", pending: "Moving…" },
  ],
};

/** The status changes allowed from the current status, as one form per button. */
export function StatusControls({
  id,
  status,
  action,
  confirmArchive,
}: {
  id: number;
  status: CatalogStatus;
  action: StatusAction;
  /** Shown in a confirm() before archiving. */
  confirmArchive: string;
}) {
  const [state, formAction] = useActionState(action, { status: "idle" });

  return (
    <div className="flex flex-col gap-3">
      <form
        action={formAction}
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
          if (submitter?.value === "archived" && !window.confirm(confirmArchive)) event.preventDefault();
        }}
      >
        <input type="hidden" name="id" value={id} />
        {transitions[status].map((option) => (
          <SubmitButton
            key={option.to}
            name="status"
            value={option.to}
            pendingLabel={option.pending}
            className={`btn btn-sm ${option.primary ? "" : "btn-secondary"}`}
          >
            {option.label}
          </SubmitButton>
        ))}
      </form>
      {state.status === "error" && state.message ? <FormNotice tone="error">{state.message}</FormNotice> : null}
      {state.status === "success" ? <FormNotice tone="success">{state.message}</FormNotice> : null}
    </div>
  );
}
