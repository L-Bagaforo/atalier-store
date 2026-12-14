"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { type CategoryFormState, saveCategory } from "@/app/admin/categories/actions";
import { slugify } from "@/lib/admin-catalog";
import { AdminField, FormNotice, SubmitButton } from "./form-parts";

const initialState: CategoryFormState = { status: "idle" };

export function CategoryForm({
  categoryId,
  initial,
  slugLocked,
}: {
  /** Omit to create a category. */
  categoryId?: number;
  initial: { title: string; slug: string; sortOrder: string };
  slugLocked: boolean;
}) {
  const [state, formAction] = useActionState(saveCategory, initialState);
  const creating = categoryId === undefined;
  const errors = state.status === "error" ? state.fieldErrors : {};
  const values = state.status === "error" ? state.values : undefined;
  const [slug, setSlug] = useState(initial.slug);
  const [slugEdited, setSlugEdited] = useState(!creating);
  const p = creating ? "new-category" : `category-${categoryId}`;

  return (
    <form action={formAction} noValidate className="flex flex-col gap-6">
      {categoryId !== undefined ? <input type="hidden" name="id" value={categoryId} /> : null}
      {state.status === "error" && state.message ? <FormNotice tone="error">{state.message}</FormNotice> : null}
      {state.status === "success" ? <FormNotice tone="success">{state.message}</FormNotice> : null}

      <AdminField idPrefix={p} name="title" label="Title" error={errors.title}>
        {(props) => (
          <input
            {...props}
            defaultValue={values?.title ?? initial.title}
            maxLength={60}
            className="field"
            onChange={(event) => {
              if (!slugEdited) setSlug(slugify(event.target.value));
            }}
          />
        )}
      </AdminField>
      <AdminField
        idPrefix={p}
        name="slug"
        label="Slug"
        error={errors.slug}
        hint={
          slugLocked
            ? "Fixed once published: it is in links and the site navigation."
            : `The category's address: /categories/${slug || "…"}`
        }
      >
        {(props) => (
          <input
            {...props}
            value={slug}
            onChange={(event) => {
              setSlug(event.target.value);
              setSlugEdited(true);
            }}
            disabled={slugLocked}
            spellCheck={false}
            maxLength={60}
            className="field"
          />
        )}
      </AdminField>
      <AdminField
        idPrefix={p}
        name="sortOrder"
        label="Sort order"
        error={errors.sortOrder}
        hint="Lower numbers come first in category listings."
      >
        {(props) => (
          <input
            {...props}
            defaultValue={values?.sortOrder ?? initial.sortOrder}
            inputMode="numeric"
            className="field"
          />
        )}
      </AdminField>

      <div className="flex flex-wrap items-center gap-3 border-t pt-6">
        <SubmitButton pendingLabel="Saving…">{creating ? "Create draft" : "Save changes"}</SubmitButton>
        <Link href="/admin/categories" className="btn btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}
