import Link from "next/link";
import { primaryNav } from "@/lib/catalog";
import { AccountLink } from "./account-link";
import { WelcomeBanner } from "./auth/welcome-banner";
import { BagLink } from "./bag-link";
import { HeartIcon, SearchIcon, UserIcon } from "./icons";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";

const iconButton = "btn btn-ghost btn-icon btn-sm";

export function SiteHeader() {
  return (
    <>
      <div className="bg-ink text-paper">
        <p className="layout-page py-2 text-center text-micro uppercase">
          Complimentary express shipping and returns
        </p>
      </div>

      <header className="sticky top-0 z-40 border-b bg-paper/95 backdrop-blur-sm">
        <div className="layout-page grid h-header grid-cols-[1fr_auto_1fr] items-center gap-4">
          {/* Left: drawer + search on small screens, primary nav on large */}
          <div className="flex items-center">
            <MobileMenu links={primaryNav} />
            <Link href="/search" aria-label="Search" className={`${iconButton} lg:hidden`}>
              <SearchIcon />
            </Link>

            <nav aria-label="Main" className="hidden lg:block">
              <ul className="flex items-center gap-5 xl:gap-7">
                {primaryNav.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="link-reveal eyebrow">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <Logo className="text-[1.25rem] lg:text-[1.625rem]" />

          {/* Right: utilities */}
          <div className="-mr-2.5 flex items-center justify-end">
            <Link href="/search" aria-label="Search" className={`${iconButton} hidden lg:inline-flex`}>
              <SearchIcon />
            </Link>
            <AccountLink aria-label="Account" className={`${iconButton} hidden sm:inline-flex`}>
              <UserIcon />
            </AccountLink>
            <Link href="/wishlist" aria-label="Wishlist" className={`${iconButton} hidden sm:inline-flex`}>
              <HeartIcon />
            </Link>
            <BagLink className={iconButton} />
          </div>
        </div>
        <WelcomeBanner />
      </header>
    </>
  );
}
