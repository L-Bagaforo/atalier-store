/** Placeholder while an admin page checks the session and loads. */
export function AdminSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="h-3 w-24 animate-pulse bg-surface" />
      <div className="mt-3 h-10 w-64 animate-pulse bg-surface" />
      <div className="mt-8 h-40 w-full animate-pulse bg-surface" />
    </div>
  );
}
