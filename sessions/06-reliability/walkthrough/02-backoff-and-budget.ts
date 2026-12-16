/**
 * Module 06 · Code-along 2 — Backoff, jitter, Retry-After and retry budgets
 *
 * Run it:    npm run lab -- 06 walk 2
 * Check it:  npm run typecheck
 *
 * TRY lines are experiments: uncomment one, observe, then comment it out again.
 */

const clientRandoms = [0.12, 0.87, 0.45, 0.03, 0.66];
const now = Date.parse('2026-12-16T09:00:00Z');

// STEP 2.1 — Exponential growth, then a cap. Without the cap, attempt 10 waits 51 seconds.
// TODO: `const baseMs = 100` and `const capMs = 2_000`.
//       For attempt 1..7: exponential = baseMs * 2 ** (attempt - 1).
//       Log '2.1 attempt', attempt, 'ceiling', Math.min(capMs, exponential), `(raw ${exponential})`.

// STEP 2.2 — Jitter spreads clients out. random is injected so the output is repeatable.
// TODO: `const ceiling = 800`. noJitter = every client waits ceiling.
//       fullJitter = clientRandoms.map((r) => Math.floor(r * ceiling)).
//       Log '2.2 no jitter:  ', noJitter.join(' ') and '2.2 full jitter:', fullJitter.join(' ').

// STEP 2.3 — Honour Retry-After: seconds ("120") or an HTTP date. The server knows best.
// TODO: `function retryAfterMs(header: string | null, nowMs: number): number | undefined`:
//         null or blank -> undefined; a finite Number(header) -> seconds * 1_000 (never below 0);
//         otherwise Date.parse(header): NaN -> undefined, else Math.max(0, at - nowMs).
//       For header of ['120', '0', 'Wed, 16 Dec 2026 09:00:30 GMT', 'soon', null]:
//         log '2.3', JSON.stringify(header), '->', retryAfterMs(header, now).

// TRY 2.3 — call retryAfterMs(undefined, now). What does the checker say?
// retryAfterMs(undefined, now);

// STEP 2.4 — A retry budget: retries may add at most 10% extra load (but always allow a few).
// TODO: `class RetryBudget` with private #requests = 0 and #retries = 0, and
//       `constructor(readonly ratio: number, readonly minRetries: number) {}`.
//       recordRequest(): void adds one request.
//       tryRetry(): boolean — allowed = Math.max(minRetries, requests * ratio);
//         false if retries >= allowed, else count the retry and return true.
//       Simulate an outage: `const budget = new RetryBudget(0.1, 3)`; 100 requests that all fail;
//       each records a request, then tries up to 3 retries (break when tryRetry() is false).
//       Count budgetedRetries. Log '2.4 naive:   ', 100 + 100 * 3, 'calls hit the sick service'
//       and '2.4 budgeted:', 100 + budgetedRetries, 'calls hit the sick service'.

export { clientRandoms, now };
