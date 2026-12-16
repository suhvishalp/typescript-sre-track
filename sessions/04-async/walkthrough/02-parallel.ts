/**
 * Module 04 · Code-along 2 — Sequential vs parallel; Promise.all, allSettled, race, any
 *
 * Run it:    npm run lab -- 04 walk 2
 * Check it:  npm run typecheck
 *
 * Timings are rounded to the nearest 50 ms; your numbers may differ by a few ms.
 */
import { setTimeout as sleep } from 'node:timers/promises';

// A fake health check: waits `ms`, then resolves with the service name or rejects.
async function check(
  service: string,
  ms: number,
  fail = false,
): Promise<string> {
  await sleep(ms);
  if (fail) throw new Error(`${service}: 503 Service Unavailable`);
  return `${service} ok`;
}

function stopwatch(): () => number {
  const started = performance.now();
  return () => Math.round((performance.now() - started) / 50) * 50;
}

// STEP 2.1 — sequential: each await waits for the previous one. Predict the total.
// TODO: let elapsed = stopwatch();
//       for each of 'checkout-api', 'inventory-api', 'payments-api': await check(service, 100);
//       Log '2.1 sequential:' elapsed() 'ms'

// STEP 2.2 — parallel: start all, then await all. Predict the total.
// TODO: elapsed = stopwatch();
//       const results = await Promise.all([ check('checkout-api', 100),
//         check('inventory-api', 150), check('payments-api', 100) ]);
//       Hover results. Log '2.2 Promise.all:' elapsed() 'ms' results

// STEP 2.3 — Promise.all fails fast on the first rejection; allSettled never rejects.
// TODO: in a try, await Promise.all([check('checkout-api', 50), check('payments-api', 20, true)]);
//       catch: log '2.3 all rejected:' with the message.
//       const settled = await Promise.allSettled([ the same two checks ]);
//       for each outcome: if outcome.status === 'fulfilled' log '2.3 fulfilled:' outcome.value
//       else log '2.3 rejected:' (outcome.reason as Error).message

// STEP 2.4 — race: first to settle wins (either way). any: first to fulfil wins.
// TODO: const timeout = (ms: number) =>
//         sleep(ms).then(() => { throw new Error(`timed out after ${ms} ms`); });
//       race check('payments-api', 300) against timeout(100); log '2.4 race:' with the message.
//       const firstHealthy = await Promise.any([check('replica-a', 80, true),
//         check('replica-b', 120), check('replica-c', 200)]);
//       Log '2.4 any:' firstHealthy
//       Promise.any two failing checks (10 ms and 20 ms); in the catch log
//       '2.4 any, all failed:' error instanceof AggregateError, (error as AggregateError).errors.length

// TRY 2.2 — forgetting `await` gives you promises, not strings. What does the checker say?
// const names: string[] = [check('checkout-api', 10)];

// Keeps lint quiet until you use these names. Delete this when you are done.
void check;
void stopwatch;
