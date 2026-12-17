/**
 * Session 05 · Code-along 4 — Structural typing and readonly arrays
 *
 * Run it:    npm run lab -- 05 walk 4
 * Check it:  npm run typecheck
 */
import { isSlow } from './helpers/metrics.js';

// STEP 4.1 — structural typing: shapes, not names. HealthCheck is declared here; isSlow wants a
// LatencySample from another module (open helpers/metrics.ts). Will a HealthCheck fit?
// TODO: interface HealthCheck {
//         service: string;
//         status: number;
//         latencyMs: number;
//       }
//       const check: HealthCheck = { service: 'inventory-api', status: 200, latencyMs: 412 };
//       console.log('4.1', check.service, 'slow?', isSlow(check));

// STEP 4.2 — excess property checks apply only to a fresh object literal. Uncomment one TRY at a time.
// TRY 4.2a: isSlow({ service: 'checkout-api', status: 200, latencyMs: 123 });
// TRY 4.2b: isSlow({ service: 'checkout-api', latencyMS: 123 });

// STEP 4.3 — a readonly array parameter: the function promises not to change the caller's array.
// First add the type to the import at the top, with an inline `type` modifier:
//   import { isSlow, type LatencySample } from './helpers/metrics.js';
// TODO: function slowest(samples: readonly LatencySample[]): LatencySample | undefined {
//         return [...samples].sort((a, b) => b.latencyMs - a.latencyMs)[0];
//       }
//       const checks: HealthCheck[] = [
//         { service: 'checkout-api', status: 200, latencyMs: 123 },
//         check,
//         { service: 'payments-api', status: 503, latencyMs: 87 },
//       ];
//       console.log('4.3 slowest:', slowest(checks)?.service);
//       console.log('4.3 order unchanged:', checks.map((c) => c.service).join(', '));
// TRY 4.3: in slowest, replace [...samples].sort( with samples.sort( — what does the checker say?

// STEP 4.4 — as const: a readonly tuple of literal types. ReadonlyArray<T> is the same as readonly T[].
// TODO: const services = ['checkout-api', 'inventory-api', 'payments-api'] as const;
//       const sloMs: ReadonlyArray<number> = [300, 300, 250];
//       console.log('4.4', services.join(' | '), '· tightest SLO', Math.min(...sloMs), 'ms');
// TRY 4.4a: services.push('search-api');
// TRY 4.4b: const names: string[] = services;

// Keeps lint quiet until you use isSlow. Delete this line when you are done.
void isSlow;
