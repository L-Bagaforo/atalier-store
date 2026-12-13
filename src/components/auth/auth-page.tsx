import Link from "next/link";

/** Shared frame for the sign-in and sign-up pages: narrow column and breadcrumb. */
export function AuthPageShell({ children }: { children: React.ReactNode }) {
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
            Account
          </li>
        </ol>
      </nav>
      {children}
    </div>
  );
}

export function AuthHeader({ eyebrow, title, intro }: { eyebrow: string; title: string; intro?: string }) {
  return (
    <header className="mt-6 mb-8 border-b pb-6 lg:mb-10">
      <p className="eyebrow mb-3 text-muted">{eyebrow}</p>
      <h1 className="text-heading">{title}</h1>
      {intro ? <p className="mt-4 text-body text-muted">{intro}</p> : null}
    </header>
  );
}

export function AuthSkeleton({ fields }: { fields: number }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="mt-6 mb-8 border-b pb-6 lg:mb-10">
        <div className="h-3 w-24 animate-pulse bg-surface" />
        <div className="mt-3 h-10 w-64 animate-pulse bg-surface" />
      </div>
      <div className="flex flex-col gap-6">
        {Array.from({ length: fields }, (_, i) => (
          <div key={i} className="h-12 w-full animate-pulse bg-surface" />
        ))}
      </div>
    </div>
  );
}

/** "Already have an account? Sign in" style link between the two forms. */
export function AuthSwitch({ prompt, label, href }: { prompt: string; label: string; href: string }) {
  return (
    <p className="mt-10 border-t pt-6 text-caption text-muted">
      {prompt}{" "}
      <Link href={href} className="link text-ink">
        {label}
      </Link>
    </p>
  );
}
