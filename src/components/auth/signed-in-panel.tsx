import Link from "next/link";
import { signOut } from "@/lib/auth-actions";

function nextLabel(next: string) {
  return next === "/bag" || next.startsWith("/bag?") ? "Return to your bag" : "Continue";
}

/**
 * Shown after signing up, and to visitors who are already signed in. With
 * `next`, the primary action returns them to where they came from.
 */
export function SignedInPanel({
  title,
  message,
  next,
}: {
  title: string;
  message: string;
  next: string | null;
}) {
  return (
    <div role="status" className="flex flex-col items-start gap-6">
      <div>
        <p className="text-title">{title}</p>
        <p className="mt-2 text-body text-muted">{message}</p>
      </div>
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        {next ? (
          <>
            <Link href={next} className="btn">
              {nextLabel(next)}
            </Link>
            <Link href="/new-in" className="btn btn-secondary">
              Continue shopping
            </Link>
          </>
        ) : (
          <>
            <Link href="/new-in" className="btn">
              Continue shopping
            </Link>
            <Link href="/bag" className="btn btn-secondary">
              View your bag
            </Link>
          </>
        )}
      </div>
      <form action={signOut}>
        <button type="submit" className="link-muted text-caption">
          Sign out
        </button>
      </form>
    </div>
  );
}
