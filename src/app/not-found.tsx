import Link from "next/link";

export default function NotFound() {
  return (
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
  );
}
