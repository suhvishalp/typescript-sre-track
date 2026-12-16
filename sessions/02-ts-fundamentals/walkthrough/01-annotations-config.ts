/**
 * Module 02 · Code-along 1 — Annotations, inference and config shapes
 *
 * Run it:    npm run lab -- 02 walk 1
 * Check it:  npm run typecheck
 *
 * Hover every name you declare. The tooltip is what the checker believes.
 */

// STEP 1.1 — Let inference work inside; annotate the edges (parameters, returns).
// TODO: const port = 4020;  let retries = 3;  retries += 1;   Hover both.
// TODO: function timeoutFor(service: string, fallbackMs = 5000): number
//       returns 2000 for 'payments-api', otherwise fallbackMs.
//       Log '1.1', port, retries, timeoutFor('payments-api'), timeoutFor('x').

// TRY 1.1 — uncomment: pass a number where a string is expected.
// timeoutFor(4020);

// STEP 1.2 — An interface names the shape of a config object.
// TODO: interface Target { name: string; url: string; intervalSeconds: number;
//       timeoutMs: number; tags?: string[] }
//       const checkout: Target = { name: 'checkout-api',
//         url: 'http://localhost:4020/services/checkout-api/health',
//         intervalSeconds: 30, timeoutMs: 2000 };
//       Log '1.2', checkout.name, checkout.timeoutMs.

// TRY 1.2 — uncomment: a typo in a config key.
// const typo: Target = { name: 'x', url: 'http://x', intervalSeconds: 30, timeoutMS: 2000 };

// STEP 1.3 — Optional properties may be undefined; handle that.
// TODO: log '1.3', checkout.tags?.join(',') ?? 'no tags'.
// TODO: type Millis = number;
//       const budget: Millis = checkout.intervalSeconds * 1000 - checkout.timeoutMs;
//       Log '1.3 budget ms', budget.

// TRY 1.3 — uncomment: use an optional property without a check.
// console.log(checkout.tags.join(','));

// STEP 1.4 — readonly: config that nobody should change at runtime.
// TODO: interface SloPolicy { readonly availability: number; readonly p95LatencyMs: number }
//       const slo: SloPolicy = { availability: 0.999, p95LatencyMs: 300 };
//       const services: readonly string[] = ['checkout-api', 'inventory-api', 'payments-api'];
//       Log '1.4', slo.availability, services.length.

// TRY 1.4 — uncomment each: try to change readonly config.
// slo.availability = 0.99;
// services.push('search-api');

export {};
