import "server-only";

/**
 * Postgres error details from a failed query. Drizzle wraps the driver's error,
 * so walk the `cause` chain for the SQLSTATE code and constraint name.
 */
export function pgError(error: unknown): { code?: string; constraint?: string } {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth++) {
    const candidate = current as { code?: unknown; constraint?: unknown; cause?: unknown };
    if (typeof candidate.code === "string" && /^[0-9A-Z]{5}$/.test(candidate.code)) {
      return {
        code: candidate.code,
        constraint: typeof candidate.constraint === "string" ? candidate.constraint : undefined,
      };
    }
    current = candidate.cause;
  }
  return {};
}

/** The unique constraint a query violated, if that is why it failed. */
export function uniqueViolation(error: unknown): string | null {
  const { code, constraint } = pgError(error);
  return code === "23505" ? (constraint ?? "") : null;
}

/** The check constraint a query violated, if that is why it failed. */
export function checkViolation(error: unknown): string | null {
  const { code, constraint } = pgError(error);
  return code === "23514" ? (constraint ?? "") : null;
}
