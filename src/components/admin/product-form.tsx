"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { type ProductField, type ProductFormState, saveProduct } from "@/app/admin/products/actions";
import { slugify } from "@/lib/admin-catalog";
import { AdminField, FormNotice, SubmitButton } from "./form-parts";
import { type ImageRow, ImagesField } from "./images-field";

export type ProductFormValues = Record<Exclude<ProductField, "images">, string>;

const initialState: ProductFormState = { status: "idle" };

/**
 * Create or edit a product's details. Stock and status are managed separately
 * on the product page. Works without JavaScript except for the image list.
 */
export function ProductForm({
  productId,
  initial,
  images,
  categories,
  slugLocked,
}: {
  /** Omit to create a product. */
  productId?: number;
  initial: ProductFormValues;
  images: ImageRow[];
  categories: { id: number; title: string; status: string }[];
  slugLocked: boolean;
}) {
  const [state, formAction] = useActionState(saveProduct, initialState);
  const creating = productId === undefined;
  const errors = state.status === "error" ? state.fieldErrors : {};
  const value = (name: keyof ProductFormValues) =>
    (state.status === "error" ? state.values?.[name] : undefined) ?? initial[name];

  // On a new product the slug follows the name until it is edited by hand.
  const [slug, setSlug] = useState(initial.slug);
  const [slugEdited, setSlugEdited] = useState(!creating);

  const field = (name: keyof ProductFormValues) => ({ defaultValue: value(name) });
  const p = creating ? "new-product" : `product-${productId}`;

  return (
    <form action={formAction} noValidate className="flex flex-col gap-10">
      {productId !== undefined ? <input type="hidden" name="id" value={productId} /> : null}
      {state.status === "error" && state.message ? <FormNotice tone="error">{state.message}</FormNotice> : null}
      {state.status === "success" ? <FormNotice tone="success">{state.message}</FormNotice> : null}

      <Section title="Basics" first>
        <AdminField idPrefix={p} name="name" label="Name" error={errors.name} className="sm:col-span-2">
          {(props) => (
            <input
              {...props}
              {...field("name")}
              className="field"
              maxLength={120}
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
              ? "Fixed once published: it is in links and saved bags."
              : `The product's address: /products/${slug || "…"}`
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
              maxLength={80}
              className="field"
            />
          )}
        </AdminField>
        <AdminField idPrefix={p} name="sku" label="Style number" error={errors.sku} hint="e.g. AT-705112">
          {(props) => <input {...props} {...field("sku")} spellCheck={false} maxLength={40} className="field" />}
        </AdminField>
        <AdminField idPrefix={p} name="categoryId" label="Category" error={errors.categoryId}>
          {(props) => (
            <select {...props} {...field("categoryId")} className="field field-select">
              <option value="">Choose a category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.title}
                  {category.status === "active" ? "" : ` (${category.status})`}
                </option>
              ))}
            </select>
          )}
        </AdminField>
        <AdminField idPrefix={p} name="price" label="Price (USD)" error={errors.price} hint="Whole dollars">
          {(props) => <input {...props} {...field("price")} inputMode="numeric" className="field" />}
        </AdminField>
        <AdminField idPrefix={p} name="color" label="Color" error={errors.color}>
          {(props) => <input {...props} {...field("color")} maxLength={60} className="field" />}
        </AdminField>
        <AdminField
          idPrefix={p}
          name="badge"
          label="Badge"
          optional
          error={errors.badge}
          hint="Short label on product cards, e.g. New or Limited"
        >
          {(props) => <input {...props} {...field("badge")} maxLength={24} className="field" />}
        </AdminField>
      </Section>

      <section className="border-t pt-8">
        <ImagesField initial={images} error={errors.images} />
      </section>

      <Section title="Description">
        <AdminField
          idPrefix={p}
          name="description"
          label="Description"
          error={errors.description}
          className="sm:col-span-2"
        >
          {(props) => (
            <textarea {...props} {...field("description")} maxLength={2000} className="field field-textarea" />
          )}
        </AdminField>
        <AdminField
          idPrefix={p}
          name="details"
          label="Details"
          optional
          error={errors.details}
          hint="One per line"
          className="sm:col-span-2"
        >
          {(props) => (
            <textarea {...props} {...field("details")} maxLength={2000} className="field field-textarea" />
          )}
        </AdminField>
        <AdminField idPrefix={p} name="composition" label="Composition" error={errors.composition}>
          {(props) => <input {...props} {...field("composition")} maxLength={300} className="field" />}
        </AdminField>
        <AdminField idPrefix={p} name="care" label="Care" error={errors.care}>
          {(props) => <input {...props} {...field("care")} maxLength={300} className="field" />}
        </AdminField>
        <AdminField idPrefix={p} name="madeIn" label="Made in" error={errors.madeIn}>
          {(props) => <input {...props} {...field("madeIn")} maxLength={60} className="field" />}
        </AdminField>
      </Section>

      {creating ? (
        <Section title="Sizes">
          <AdminField
            idPrefix={p}
            name="sizes"
            label="Sizes"
            optional
            error={errors.sizes}
            hint="Comma-separated, in display order, e.g. XS, S, M, L, XL or One size. Quantities start at 0; set them after saving."
            className="sm:col-span-2"
          >
            {(props) => <input {...props} {...field("sizes")} className="field" />}
          </AdminField>
        </Section>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 border-t pt-8">
        <SubmitButton pendingLabel="Saving…">{creating ? "Create draft" : "Save changes"}</SubmitButton>
        <Link href="/admin/products" className="btn btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}

function Section({ title, first, children }: { title: string; first?: boolean; children: React.ReactNode }) {
  return (
    <section className={first ? "" : "border-t pt-8"}>
      <h2 className="eyebrow mb-6 text-muted">{title}</h2>
      <div className="grid gap-6 sm:grid-cols-2">{children}</div>
    </section>
  );
}
