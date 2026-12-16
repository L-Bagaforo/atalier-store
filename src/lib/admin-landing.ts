/**
 * Where an admin lands after signing in: the admin page they were sent from
 * (`?next=/admin/...`), otherwise the dashboard. Storefront destinations such
 * as /bag are ignored for admins.
 */
export function adminLandingPath(next: string | null): string {
  return next && /^\/admin(?:[/?#]|$)/.test(next) ? next : "/admin";
}
