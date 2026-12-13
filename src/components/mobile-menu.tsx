"use client";

import Link from "next/link";
import { useRef } from "react";
import type { NavLink } from "@/lib/catalog";
import { AccountLink } from "./account-link";
import { CloseIcon, MenuIcon } from "./icons";

const secondaryLinks: NavLink[] = [
  { label: "Wishlist", href: "/wishlist" },
  { label: "Book an appointment", href: "/appointments" },
  { label: "Contact us", href: "/contact" },
];

/** Slide-in navigation drawer for small screens, built on the native modal <dialog>. */
export function MobileMenu({ links }: { links: NavLink[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const close = () => dialogRef.current?.close();

  return (
    <>
      <button
        type="button"
        className="btn btn-ghost btn-icon btn-sm -ml-2.5 lg:hidden"
        aria-label="Open menu"
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      >
        <MenuIcon />
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Menu"
        // A click on the backdrop lands on the <dialog> itself.
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className="m-0 h-dvh max-h-none w-full max-w-sm -translate-x-full bg-paper text-ink transition-[translate,display,overlay] transition-discrete duration-(--duration-base) ease-luxe backdrop:bg-black/40 open:translate-x-0 starting:open:-translate-x-full"
      >
        <div className="flex h-full flex-col px-gutter">
          <div className="flex h-header shrink-0 items-center justify-between border-b">
            <span className="eyebrow">Menu</span>
            <button
              type="button"
              className="btn btn-ghost btn-icon btn-sm -mr-2.5"
              aria-label="Close menu"
              onClick={close}
            >
              <CloseIcon />
            </button>
          </div>

          <nav aria-label="Main" className="flex-1 overflow-y-auto py-8">
            <ul className="flex flex-col gap-5">
              {links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} onClick={close} className="text-title">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>

            <ul className="mt-10 flex flex-col gap-3 border-t pt-8">
              <li>
                <AccountLink onClick={close} className="link-muted text-caption">
                  My account
                </AccountLink>
              </li>
              {secondaryLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} onClick={close} className="link-muted text-caption">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </dialog>
    </>
  );
}
