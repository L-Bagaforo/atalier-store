import Link from "next/link";
import { footerNav } from "@/lib/catalog";
import { Logo } from "./logo";
import { NewsletterForm } from "./newsletter-form";

const footerLink =
  "text-caption text-paper/70 transition-colors duration-(--duration-fast) ease-luxe hover:text-paper";

export function SiteFooter() {
  return (
    <footer className="bg-ink text-paper">
      <div className="layout-page py-section-sm">
        <div className="grid gap-12 border-b border-paper/15 pb-12 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
          <div className="max-w-md">
            <h2 className="text-title">Sign up for Atelier updates</h2>
            <p className="mt-3 text-caption text-paper/70">
              New collections, private events and the stories behind our ateliers.
            </p>
            <div className="mt-6">
              <NewsletterForm />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            {footerNav.map((group) => (
              <nav key={group.title} aria-label={group.title}>
                <h3 className="eyebrow mb-5">{group.title}</h3>
                <ul className="flex flex-col gap-3">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className={footerLink}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-6 pt-8 sm:flex-row sm:items-center">
          <Logo className="text-[1.125rem]" />
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-micro uppercase text-paper/70">
            <span>United States · USD</span>
            <span>© 2026 Atelier</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
