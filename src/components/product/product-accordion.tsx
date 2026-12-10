import type { ReactNode } from "react";
import { PlusIcon } from "../icons";

/** Native <details> disclosure: accessible and works without JavaScript. */
export function AccordionItem({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={defaultOpen} className="group border-b">
      <summary className="eyebrow flex cursor-pointer list-none items-center justify-between py-5 [&::-webkit-details-marker]:hidden">
        {title}
        <PlusIcon className="size-4 transition-transform duration-(--duration-base) ease-luxe group-open:rotate-45" />
      </summary>
      <div className="pb-6 text-caption text-muted">{children}</div>
    </details>
  );
}
