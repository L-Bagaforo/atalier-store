import Link from "next/link";
import type { NavLink } from "@/lib/catalog";

/** Eyebrow + title on the left, optional "view all" link on the right. */
export function SectionHeading({
  eyebrow,
  title,
  link,
  id,
}: {
  eyebrow?: string;
  title: string;
  link?: NavLink;
  id?: string;
}) {
  return (
    <div className="mb-8 flex items-end justify-between gap-6 lg:mb-12">
      <div>
        {eyebrow ? <p className="eyebrow mb-3 text-muted">{eyebrow}</p> : null}
        <h2 id={id} className="text-heading">
          {title}
        </h2>
      </div>
      {link ? (
        <Link href={link.href} className="link eyebrow shrink-0 pb-1">
          {link.label}
        </Link>
      ) : null}
    </div>
  );
}
