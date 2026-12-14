import Link from "next/link";

/** Admin page title row: optional back link, eyebrow, heading and right-aligned actions. */
export function AdminPageHeader({
  eyebrow,
  title,
  back,
  actions,
  children,
}: {
  eyebrow: string;
  title: string;
  back?: { href: string; label: string };
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="border-b pb-6">
      {back ? (
        <Link href={back.href} className="link-muted text-caption">
          ← {back.label}
        </Link>
      ) : null}
      <div className={`flex flex-wrap items-end justify-between gap-4 ${back ? "mt-4" : ""}`}>
        <div className="min-w-0">
          <p className="eyebrow text-muted">{eyebrow}</p>
          <h1 className="mt-3 text-heading break-words">{title}</h1>
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </header>
  );
}
