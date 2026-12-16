/**
 * Module 06 · Code-along 4 — Injected clocks, bulkheads and fallbacks
 *
 * Run it:    npm run lab -- 06 walk 4
 * Check it:  npm run typecheck
 *
 * TRY lines are experiments: uncomment one, observe, then comment it out again.
 */

const events: Array<[number, string]> = [
  [0, 'payments-api'],
  [60_000, 'payments-api'],
  [90_000, 'checkout-api'],
  [299_999, 'payments-api'],
  [300_000, 'payments-api'],
];

// STEP 4.1 — Inject the clock. "Don't page twice for the same service within 5 minutes."
// TODO: `type Clock = () => number`.
//       `function createPager(now: Clock, quietMs: number)` returning
//       `(service: string): 'paged' | 'suppressed'` — keep a Map of when each service was last
//       paged; suppress if now() - last < quietMs, otherwise remember now() and return 'paged'.
//       `let fakeNow = 0; const page = createPager(() => fakeNow, 5 * 60_000)`.
//       For each [at, service] of events: set fakeNow = at, then log
//       '4.1', `t=${at / 1000}s`.padEnd(10), service, page(service).

// STEP 4.2 — Inject sleep. A poller that waits between checks; the test version never waits.
// TODO: `async function pollUntilHealthy(check: () => Promise<boolean>,
//          sleep: (ms: number) => Promise<void>, intervalMs: number, maxPolls: number)
//          : Promise<number | 'gave-up'>` — poll 1..maxPolls: return the poll number when check()
//          is true; sleep(intervalMs) between polls (not after the last); else 'gave-up'.
//       `const answers = [false, false, true]` and `const slept: number[] = []`.
//       Call it with check `async () => answers.shift() ?? false`, a fake sleep that pushes ms
//       into slept, interval 5_000 and 10 polls. Log '4.2 healthy on poll', polls,
//       'after fake sleeps', slept.

// STEP 4.3 — A bulkhead: at most `limit` calls in flight to one dependency. Extra calls fail fast.
// TODO: add `import { setTimeout as delay } from 'node:timers/promises';` at the top.
//       `class Bulkhead` with private #active = 0 and `constructor(readonly limit: number) {}`.
//       `async run<T>(fn: () => Promise<T>): Promise<T>` — full? throw new Error('bulkhead full');
//       otherwise count up, `return await fn()` in a try, count down in finally.
//       `const reports = new Bulkhead(2)`. Start 5 calls at once with Promise.allSettled; each
//       awaits delay(20) and returns `report ${n}`. Log '4.3' and the results mapped to the value
//       or `rejected: ${String(r.reason)}`.

// TRY 4.3 — raise the limit at runtime. What does the checker say?
// reports.limit = 5;

// STEP 4.4 — Fallback and graceful degradation: serve the last good answer, and say so.
// TODO: `type Degradable<T> = { value: T; degraded: boolean }`.
//       `async function withFallback<T>(primary: () => Promise<T>, fallback: () => T)
//          : Promise<Degradable<T>>` — primary's value with degraded false; on any error,
//          fallback() with degraded true.
//       `let lastGoodStock: Record<string, number> = { BOOK: 8, PEN: 0 }` and `let inventoryUp = true`.
//       `const fetchStock` — throws new Error('inventory-api 503') when inventoryUp is false;
//       otherwise sets lastGoodStock = { BOOK: 7, PEN: 12 } and returns it.
//       Log '4.4', await withFallback(fetchStock, () => lastGoodStock).
//       Set inventoryUp = false and log the same line again.

export { events };
