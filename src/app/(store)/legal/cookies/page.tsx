import type { Metadata } from "next";
import Link from "next/link";
import { PrivacySettings } from "@/components/privacy-settings";

export const metadata: Metadata = {
  title: "Cookie settings",
  description: "What Atelier stores on your device, and how to change it.",
};

/**
 * Plain-language summary of what the storefront keeps in the browser, plus
 * the switch for optional storage. Keep the list in step with the code:
 * cookies in src/lib/bag.ts, src/lib/wishlist.ts, src/lib/welcome.ts and the
 * Better Auth session; localStorage in src/lib/privacy.ts.
 */
const essential = [
  { name: "Shopping bag", detail: "The pieces, sizes and quantities in your bag. Kept for 30 days." },
  { name: "Wishlist", detail: "The pieces you have saved. Kept for one year." },
  { name: "Sign-in session", detail: "Keeps you signed in to your account until you sign out or the session expires." },
  { name: "Welcome note", detail: "Shows a one-time greeting after you sign in, then is deleted." },
  { name: "Your privacy choice", detail: "Remembers what you chose below, so we don’t ask again." },
];

export default function CookieSettingsPage() {
  return (
    <div className="layout-prose pt-8 pb-section lg:pt-12">
      <nav aria-label="Breadcrumb" className="text-micro uppercase text-muted">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="link-muted">
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink">
            Cookie settings
          </li>
        </ol>
      </nav>

      <h1 className="mt-6 text-heading">Cookie settings</h1>
      <p className="mt-4 text-body text-muted">
        Here is everything this site keeps on your device, and why. We don&rsquo;t use advertising or
        tracking cookies.
      </p>

      <section aria-labelledby="optional-heading" className="mt-12">
        <h2 id="optional-heading" className="eyebrow mb-4">
          Optional
        </h2>
        <PrivacySettings />
      </section>

      <section aria-labelledby="essential-heading" className="mt-12">
        <h2 id="essential-heading" className="eyebrow mb-1">
          Essential
        </h2>
        <p className="mb-4 text-caption text-muted">
          Needed for the site to work, so they can&rsquo;t be switched off. They are only used by this
          site.
        </p>
        <dl className="border-t">
          {essential.map((item) => (
            <div key={item.name} className="grid gap-1 border-b py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
              <dt className="text-caption font-medium">{item.name}</dt>
              <dd className="text-caption text-muted">{item.detail}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="mt-12 text-caption text-muted">
        Questions about your data? <Link href="/contact" className="link text-ink">Contact us</Link>.
      </p>
    </div>
  );
}
