"use client";

import Image from "next/image";
import { useId, useState } from "react";
import { type ImageView, parseUnsplashId } from "@/lib/admin-catalog";
import { unsplash, unsplashDetail } from "@/lib/images";

export type ImageRow = { id: string; view: ImageView; alt: string };

type Row = ImageRow & { key: number };

/**
 * Ordered image list for the product form. Images must come from Unsplash
 * (next.config.ts only allows those), so each row takes a photo id or URL and
 * a view: the full frame or a centered close-up. The first image is the one
 * product cards show.
 */
export function ImagesField({ initial, error }: { initial: ImageRow[]; error?: string }) {
  const idPrefix = useId();
  const [rows, setRows] = useState<Row[]>(() =>
    (initial.length > 0 ? initial : [{ id: "", view: "full" as const, alt: "" }]).map((row, key) => ({ ...row, key })),
  );
  const [nextKey, setNextKey] = useState(rows.length);

  function update(key: number, patch: Partial<ImageRow>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function move(index: number, by: -1 | 1) {
    setRows((current) => {
      const next = [...current];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  }

  function add() {
    setRows((current) => [...current, { key: nextKey, id: "", view: "full", alt: "" }]);
    setNextKey((key) => key + 1);
  }

  return (
    <fieldset aria-describedby={error ? `${idPrefix}-error` : `${idPrefix}-hint`}>
      <legend className="eyebrow mb-2">Images</legend>
      <p id={`${idPrefix}-hint`} className="mb-4 text-caption text-muted">
        Unsplash photo id or URL, e.g. 1608234808654-2a8875faa7fd. The first image appears on product cards.
      </p>

      <ol className="flex flex-col gap-4">
        {rows.map((row, index) => {
          const photoId = parseUnsplashId(row.id);
          const preview = photoId
            ? (row.view === "detail" ? unsplashDetail : unsplash)(photoId, row.alt)
            : null;
          return (
            <li key={row.key} className="grid grid-cols-[3rem_1fr] gap-4 border-b pb-4 sm:grid-cols-[4rem_1fr]">
              <div className="media-well aspect-product w-full self-start">
                {preview ? (
                  <Image src={preview.src} alt="" fill sizes="64px" className="object-cover" />
                ) : null}
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
                <label className="sr-only" htmlFor={`${idPrefix}-id-${row.key}`}>
                  Image {index + 1} photo id or URL
                </label>
                <input
                  id={`${idPrefix}-id-${row.key}`}
                  name="imageId"
                  value={row.id}
                  onChange={(event) => update(row.key, { id: event.target.value })}
                  placeholder="Photo id or URL"
                  spellCheck={false}
                  aria-invalid={row.id !== "" && !photoId}
                  className="field"
                />
                <label className="sr-only" htmlFor={`${idPrefix}-view-${row.key}`}>
                  Image {index + 1} view
                </label>
                <select
                  id={`${idPrefix}-view-${row.key}`}
                  name="imageView"
                  value={row.view}
                  onChange={(event) => update(row.key, { view: event.target.value as ImageView })}
                  className="field field-select"
                >
                  <option value="full">Full frame</option>
                  <option value="detail">Close-up</option>
                </select>
                <label className="sr-only" htmlFor={`${idPrefix}-alt-${row.key}`}>
                  Image {index + 1} description
                </label>
                <input
                  id={`${idPrefix}-alt-${row.key}`}
                  name="imageAlt"
                  value={row.alt}
                  onChange={(event) => update(row.key, { alt: event.target.value })}
                  placeholder="Describe the image for screen readers"
                  maxLength={200}
                  className="field sm:col-span-2"
                />
                <div className="flex gap-4 sm:col-span-2">
                  <button
                    type="button"
                    className="link-muted text-caption disabled:opacity-40"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    Move up
                  </button>
                  <button
                    type="button"
                    className="link-muted text-caption disabled:opacity-40"
                    disabled={index === rows.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    Move down
                  </button>
                  <button
                    type="button"
                    className="link-muted text-caption disabled:opacity-40"
                    disabled={rows.length === 1}
                    onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {rows.length < 8 ? (
        <button type="button" onClick={add} className="btn btn-secondary btn-sm mt-4">
          Add image
        </button>
      ) : null}
      {error ? (
        <p id={`${idPrefix}-error`} className="mt-3 text-caption text-error">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
