import Link from "next/link";

/** Text wordmark. The negative right margin cancels the trailing letter-spacing so it centers optically. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="Atelier, home"
      className={`-mr-[0.32em] font-display font-medium uppercase tracking-[0.32em] ${className}`}
    >
      Atelier
    </Link>
  );
}
