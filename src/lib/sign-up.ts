/** Shared by the sign-up and sign-in server actions and forms. Better Auth's defaults. */
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
export const MAX_NAME_LENGTH = 100;

export type SignUpField = "name" | "email" | "password";

export type SignUpState =
  | { status: "idle" }
  | {
      status: "error";
      /** Form-level message, e.g. a server failure. */
      message?: string;
      fieldErrors: Partial<Record<SignUpField, string>>;
      /** Echoed back so the form keeps what was typed (never the password). */
      values: { name: string; email: string };
    }
  | { status: "success"; name: string; next: string | null };

export type SignInField = "email" | "password";

export type SignInState =
  | { status: "idle" }
  | {
      status: "error";
      message?: string;
      fieldErrors: Partial<Record<SignInField, string>>;
      /** Echoed back so the form keeps the email (never the password). */
      values: { email: string };
    }
  | { status: "success"; name: string; next: string | null };

/**
 * Where to send the customer after signing up or in, from a `?next=` value. Only
 * same-site paths are allowed so the link can't send them to another site, and
 * never the account forms themselves.
 */
export function safeNextPath(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/")) return null;
  if (value.startsWith("//") || value.startsWith("/\\")) return null;
  if (isAuthPath(value)) return null;
  return value;
}

/** True for /sign-in and /sign-up, with or without a query. */
export function isAuthPath(path: string): boolean {
  return /^\/sign-(in|up)(?:[?#/]|$)/.test(path);
}

/** Sign-up URL that returns the customer to `next` afterwards. */
export function signUpHref(next?: string | null): string {
  return next ? `/sign-up?next=${encodeURIComponent(next)}` : "/sign-up";
}

/** Sign-in URL that returns the customer to `next` afterwards. */
export function signInHref(next?: string | null): string {
  return next ? `/sign-in?next=${encodeURIComponent(next)}` : "/sign-in";
}
