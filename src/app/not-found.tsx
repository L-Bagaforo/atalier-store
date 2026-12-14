import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

/**
 * Global 404. It sits outside the (store) group, so it draws the storefront
 * chrome itself. Non-admins who open /admin see this page too.
 */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <section className="layout-prose flex flex-col items-center py-section text-center">
          <p className="eyebrow text-muted">Error 404</p>
          <h1 className="mt-4 text-heading">This page could not be found</h1>
          <p className="mt-5 text-body text-muted">
            The piece or page you&rsquo;re looking for may have moved or is no longer available.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/" className="btn">
              Return home
            </Link>
            <Link href="/new-in" className="btn btn-secondary">
              Shop New In
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
