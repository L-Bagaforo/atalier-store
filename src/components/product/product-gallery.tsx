"use client";

import Image from "next/image";
import { useState } from "react";
import type { ImageAsset } from "@/lib/images";

/**
 * Small screens: full-width swipe carousel with a position counter.
 * Large screens: images stacked at full column width while the info panel stays sticky.
 */
export function ProductGallery({ images, productName }: { images: ImageAsset[]; productName: string }) {
  const [active, setActive] = useState(0);

  return (
    <div className="relative">
      <ul
        aria-label={`${productName} images`}
        onScroll={(event) => {
          const { scrollLeft, clientWidth } = event.currentTarget;
          if (clientWidth > 0) setActive(Math.round(scrollLeft / clientWidth));
        }}
        className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto lg:flex-col lg:gap-grid-x lg:overflow-visible lg:snap-none"
      >
        {images.map((image, index) => (
          <li key={image.src} className="media-well aspect-product w-full shrink-0 snap-start">
            <Image
              src={image.src}
              alt={image.alt}
              fill
              preload={index === 0}
              fetchPriority={index === 0 ? "high" : undefined}
              sizes="(min-width: 1280px) 66vw, (min-width: 1024px) 60vw, 100vw"
            />
          </li>
        ))}
      </ul>

      {images.length > 1 ? (
        <p
          aria-hidden="true"
          className="price absolute bottom-3 left-1/2 -translate-x-1/2 bg-paper/85 px-2.5 py-1 lg:hidden"
        >
          {active + 1} / {images.length}
        </p>
      ) : null}
    </div>
  );
}
