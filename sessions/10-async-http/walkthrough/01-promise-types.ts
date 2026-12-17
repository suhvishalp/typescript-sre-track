/**
 * Session 10 · Code-along 1 — Promise<T>, async/await and what they do to types
 *
 * Run it:    npm run lab -- 10 walk 1
 * Check it:  npm run typecheck
 */
import { countOpenIncidents, elapsed, probe } from './helpers/fakes.js';

// STEP 1.1 — An async function ALWAYS returns a Promise. You write `return true`; the caller gets Promise<boolean>.
// TODO: async function isHealthy(service: string): Promise<boolean> {
//         const check = await probe(service); // await unwraps Promise<HealthCheck> to HealthCheck
//         return check.status < 500 && check.latencyMs <= 300;
//       }
//
//       const pending = isHealthy('checkout-api'); // hover: Promise<boolean>
//       console.log('1.1', pending instanceof Promise, await pending);

// TRY 1.1a — a Promise is not the value inside it.
// const healthy: boolean = isHealthy('checkout-api');
// TRY 1.1b — forgot await: a Promise object is always truthy.
// if (isHealthy('payments-api')) console.log('payments is healthy?!');
// TRY 1.1c — the declared return type of an async function must be a Promise.
// async function broken(): boolean { return true; }

// STEP 1.2 — Awaited<T> is "what await gives you". Combine it with ReturnType (Session 08).
// TODO: type ProbeResult = Awaited<ReturnType<typeof probe>>; // hover: HealthCheck
//       type Unwrapped = Awaited<Promise<Promise<number>>>; // hover: number (await unwraps all the way)
//       const sample: ProbeResult = await probe('inventory-api');
//       const count: Unwrapped = await countOpenIncidents();
//       console.log('1.2', sample.service, sample.latencyMs, 'ms ·', count, 'open');

// STEP 1.3 — Sequential awaits add up. Promise.all runs them together and keeps each type in a TUPLE.
const sequentialStart = performance.now();
const first = await probe('checkout-api');
const second = await probe('inventory-api');
const third = await probe('payments-api');
console.log(
  '1.3 one by one ',
  elapsed(sequentialStart),
  first.status,
  second.status,
  third.status,
);

// TODO: const parallelStart = performance.now();
//       const [check, openCount] = await Promise.all([
//         probe('checkout-api'),
//         countOpenIncidents(),
//       ]); // hover: const check: HealthCheck, const openCount: number
//       console.log('1.3 Promise.all', elapsed(parallelStart), check.service, openCount);
//
//       const services = ['checkout-api', 'inventory-api', 'payments-api'];
//       const checks = await Promise.all(services.map(probe)); // hover: HealthCheck[] (an array in, an array out)
//       console.log('1.3', checks.map((c) => `${c.service}=${c.status}`).join(' '));

// STEP 1.4 — Promise.all rejects as soon as ONE promise rejects. allSettled never rejects:
//            each entry is a union you narrow on `status`.
// TODO: const settled = await Promise.allSettled([
//         probe('checkout-api'),
//         probe('search-api'),
//       ]); // hover: PromiseSettledResult<HealthCheck>[]
//       for (const result of settled) {
//         if (result.status === 'fulfilled') {
//           console.log('1.4 fulfilled', result.value.service, result.value.status);
//         } else {
//           const reason: unknown = result.reason; // typed `any`: treat it as unknown
//           console.log('1.4 rejected ', reason instanceof Error ? reason.message : reason);
//         }
//       }

// TRY 1.4 — `value` only exists on the fulfilled branch.
// console.log(settled[0]?.value);

// Keeps lint quiet until you use countOpenIncidents. Delete this line when you are done.
void countOpenIncidents;
