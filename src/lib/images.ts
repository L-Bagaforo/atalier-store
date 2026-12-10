/**
 * Remote image sources. Kept free of server-only imports so next.config.ts can
 * share the exact query strings allowed by `images.remotePatterns`.
 */

/** Full frame. Every Unsplash URL uses one of these exact query strings (the allowlist requires it). */
export const UNSPLASH_SEARCH = "?fm=jpg&fit=max&w=2400&q=80";
/** Close-up: a 2.2x zoom on the center of the same photo, used as a product detail view. */
export const UNSPLASH_DETAIL_SEARCH =
  "?fm=jpg&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.5&fp-z=2.2&w=1600&h=2000&q=80";

export type ImageAsset = {
  src: string;
  alt: string;
};

export function unsplash(id: string, alt: string): ImageAsset {
  return { src: `https://images.unsplash.com/photo-${id}${UNSPLASH_SEARCH}`, alt };
}

export function unsplashDetail(id: string, alt: string): ImageAsset {
  return { src: `https://images.unsplash.com/photo-${id}${UNSPLASH_DETAIL_SEARCH}`, alt };
}
