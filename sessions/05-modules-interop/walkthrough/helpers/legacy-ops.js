// A plain JavaScript helper from the old on-call scripts. It stays JavaScript: don't edit it.
// Code-along 3: describe it for the checker in legacy-ops.d.ts, next to this file.

/** Default base delay for retries, in milliseconds. */
export const DEFAULT_BASE_MS = 200;

/** Exponential backoff delays: backoffDelays(4) → [200, 400, 800, 1600]. */
export function backoffDelays(attempts, baseMs = DEFAULT_BASE_MS) {
  return Array.from(
    { length: attempts },
    (_, attempt) => baseMs * 2 ** attempt,
  );
}

/** Hide all but the last 4 characters of a secret, for logs: 'rk_live_8f3a2c9d' → '************2c9d'. */
export function maskSecret(secret) {
  return '*'.repeat(Math.max(secret.length - 4, 0)) + secret.slice(-4);
}
