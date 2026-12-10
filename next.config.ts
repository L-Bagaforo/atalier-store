import type { NextConfig } from "next";
import { UNSPLASH_DETAIL_SEARCH, UNSPLASH_SEARCH } from "./src/lib/images";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Only Unsplash photos, and only with the exact query strings the app uses.
    remotePatterns: [UNSPLASH_SEARCH, UNSPLASH_DETAIL_SEARCH].map((search) => ({
      protocol: "https" as const,
      hostname: "images.unsplash.com",
      port: "",
      pathname: "/photo-*",
      search,
    })),
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
