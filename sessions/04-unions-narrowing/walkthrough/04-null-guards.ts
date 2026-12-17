/**
 * Session 04 · Code-along 4 — null and undefined guards: ?., ?? vs ||, and the ! smell
 *
 * Run it:    npm run lab -- 04 walk 4
 * Check it:  npm run typecheck
 *
 * "TODO (type it)": type it yourself.
 */

interface ServiceSummary {
  service: string;
  p95Ms?: number; // undefined when we have no data yet
  lastError?: { message: string; at: string };
}

const summaries: ServiceSummary[] = [
  { service: 'checkout-api', p95Ms: 0 }, // served from cache: 0 ms is a real value
  {
    service: 'inventory-api',
    p95Ms: 412,
    lastError: { message: 'pool exhausted', at: '2026-12-16T09:00:04.000Z' },
  },
  { service: 'payments-api' }, // no data yet
];

// STEP 4.1 — an optional property is `number | undefined`. Check for undefined before using it.
// TODO (type it):
// for (const summary of summaries) {
//   if (summary.p95Ms !== undefined) {
//     console.log('4.1', summary.service, 'p95', summary.p95Ms.toFixed(0), 'ms');
//   } else {
//     console.log('4.1', summary.service, 'no data');
//   }
// }

// TRY 4.1 — use p95Ms without the check. What does the checker say?
// for (const summary of summaries) console.log(summary.p95Ms.toFixed(0));

// STEP 4.2 — optional chaining: stop and give undefined if the left side is null or undefined.
// TODO (type it):
// for (const summary of summaries) {
//   const message = summary.lastError?.message;
//   console.log('4.2', summary.service, 'last error:', message ?? 'none');
// }

// STEP 4.3 — ?? vs ||: || falls back on ANY falsy value (0, '', false); ?? only on null and undefined.
// TODO (type it):
// for (const summary of summaries) {
//   const withOr = summary.p95Ms || 'no data';
//   const withNullish = summary.p95Ms ?? 'no data';
//   console.log(
//     '4.3',
//     summary.service.padEnd(14),
//     'with ||:',
//     withOr,
//     ' with ??:',
//     withNullish,
//   );
// }

// STEP 4.4 — find() can return undefined. Handle it instead of silencing it with `!`.
// TODO (type it):
// function p95For(service: string): string {
//   const found = summaries.find((summary) => summary.service === service);
//   if (found === undefined) return `${service}: not monitored`;
//   return `${service}: ${found.p95Ms ?? 'no data'}`;
// }
// console.log('4.4', p95For('inventory-api'));
// console.log('4.4', p95For('search-api'));

// TRY 4.4 — the non-null assertion `!` tells the checker "trust me, it's there". It compiles. Run it:
// console.log(summaries.find((summary) => summary.service === 'search-api')!.service);

// Keeps lint quiet until you use `summaries`. Delete this line when you are done.
void summaries;
