"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { invalidateCatalog } from "@/lib/admin-cache";
import { type AdminFormState, isCatalogStatus, SLUG_PATTERN, STATUS_LABELS } from "@/lib/admin-catalog";
import { uniqueViolation } from "@/lib/db-errors";

export type CategoryField = "title" | "slug" | "sortOrder";
export type CategoryFormState = AdminFormState<CategoryField>;

/**
 * Creates a category (as a draft) or updates one. Like products, the slug can
 * only change while the category is a draft: it is part of every URL and link
 * to the category.
 */
export async function saveCategory(_previous: CategoryFormState, formData: FormData): Promise<CategoryFormState> {
  await requireAdmin();

  const id = Number(formData.get("id")) || null;
  const title = String(formData.get("title") ?? "").trim();
  let slug = String(formData.get("slug") ?? "").trim().toLowerCase();
  const sortOrderRaw = String(formData.get("sortOrder") ?? "").trim() || "0";
  const values = { title, slug, sortOrder: sortOrderRaw };

  const existing = id
    ? ((await db.query.categories.findFirst({
        where: eq(categories.id, id),
        columns: { id: true, slug: true, status: true },
      })) ?? null)
    : null;
  if (id && !existing) return { status: "error", message: "This category no longer exists.", fieldErrors: {}, values };
  if (existing && existing.status !== "draft") slug = existing.slug;

  const fieldErrors: Partial<Record<CategoryField, string>> = {};
  if (!title) fieldErrors.title = "Required.";
  else if (title.length > 60) fieldErrors.title = "Use 60 characters or fewer.";
  if (!slug) fieldErrors.slug = "Required.";
  else if (slug.length > 60 || !SLUG_PATTERN.test(slug))
    fieldErrors.slug = "Lowercase letters, numbers and single hyphens only.";
  const sortOrder = Number(sortOrderRaw);
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999)
    fieldErrors.sortOrder = "A whole number from 0 to 9999.";
  if (Object.keys(fieldErrors).length > 0)
    return { status: "error", message: "Please correct the highlighted fields.", fieldErrors, values };

  let categoryId: number;
  try {
    if (existing) {
      await db.update(categories).set({ title, slug, sortOrder }).where(eq(categories.id, existing.id));
      categoryId = existing.id;
    } else {
      const [created] = await db
        .insert(categories)
        .values({ title, slug, sortOrder, status: "draft" })
        .returning({ id: categories.id });
      categoryId = created.id;
    }
  } catch (error) {
    if (uniqueViolation(error) === "categories_slug_unique")
      return { status: "error", fieldErrors: { slug: "Another category uses this slug." }, values };
    console.error("Saving category failed", error);
    return { status: "error", message: "The category couldn't be saved. Please try again.", fieldErrors: {}, values };
  }

  invalidateCatalog({ categories: [slug, ...(existing ? [existing.slug] : [])] });
  if (!existing) redirect(`/admin/categories/${categoryId}?created=1`);
  return { status: "success", message: "Changes saved." };
}

export type CategoryStatusState = AdminFormState<"status">;

/** Hiding a category also hides every product in it from the storefront. */
export async function setCategoryStatus(
  _previous: CategoryStatusState,
  formData: FormData,
): Promise<CategoryStatusState> {
  await requireAdmin();

  const id = Number(formData.get("id"));
  const status = formData.get("status");
  if (!Number.isInteger(id) || !isCatalogStatus(status))
    return { status: "error", message: "Unknown category or status.", fieldErrors: {} };

  const [updated] = await db
    .update(categories)
    .set({ status })
    .where(eq(categories.id, id))
    .returning({ slug: categories.slug });
  if (!updated) return { status: "error", message: "This category no longer exists.", fieldErrors: {} };

  invalidateCatalog({ categories: [updated.slug] });
  return { status: "success", message: `Status set to ${STATUS_LABELS[status].toLowerCase()}.` };
}
