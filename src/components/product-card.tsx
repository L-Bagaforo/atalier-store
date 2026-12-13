import Image from "next/image";
import Link from "next/link";
import { formatPrice, type Product, stockStatus, totalStock } from "@/lib/products";
import { WishlistButton } from "./wishlist-button";

export function ProductCard({
  product,
  sizes,
  preload = false,
}: {
  product: Product;
  sizes: string;
  /** Set for cards visible on first paint (the page's largest image). */
  preload?: boolean;
}) {
  const [image] = product.images;
  const soldOut = stockStatus(totalStock(product)) === "out_of_stock";
  const label = soldOut ? "Sold out" : product.badge;

  return (
    <article className="group relative">
      <Link href={`/products/${product.slug}`} className="block">
        <div className="media-well aspect-product">
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes={sizes}
            preload={preload}
            className={`transition-transform duration-(--duration-slow) ease-luxe group-hover:scale-[1.03] ${soldOut ? "opacity-60" : ""}`}
          />
        </div>

        <div className="mt-3 flex flex-col gap-1 pr-2">
          {label ? <p className="text-micro uppercase text-muted">{label}</p> : null}
          <h3 className="text-caption">{product.name}</h3>
          <p className="price text-muted">{formatPrice(product.price)}</p>
        </div>
      </Link>

      <WishlistButton
        productSlug={product.slug}
        productName={product.name}
        className="absolute top-1.5 right-1.5"
      />
    </article>
  );
}
