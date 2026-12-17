/**
 * Session 04 · Code-along 3 — Custom type predicates for unknown input
 *
 * Run it:    npm run lab -- 04 walk 3
 * Check it:  npm run typecheck
 *
 * "TODO (type it)": type it yourself. "TODO (uncomment)": select and press Ctrl+/ (Cmd+/ on Mac).
 */

export interface HealthCheck {
  service: string;
  status: number;
  latencyMs: number;
}

// What a monitoring endpoint sent us. Two of the four entries are not health checks.
const body =
  '[{"service":"checkout-api","status":200,"latencyMs":123},' +
  '{"service":"inventory-api","status":"200"},' +
  'null,' +
  '{"service":"payments-api","status":503,"latencyMs":87}]';

// JSON.parse returns any. Store it as unknown so the checker makes us look before we use it.
const data: unknown = JSON.parse(body);

// STEP 3.1 — a type predicate: returns boolean at runtime, and tells the checker what `true` means.
// TODO (type it):
// function isHealthCheck(value: unknown): value is HealthCheck {
//   if (typeof value !== 'object' || value === null) return false; // typeof null is 'object'!
//   return (
//     'service' in value &&
//     typeof value.service === 'string' &&
//     'status' in value &&
//     typeof value.status === 'number' &&
//     'latencyMs' in value &&
//     typeof value.latencyMs === 'number'
//   );
// }

// STEP 3.2 — use it in an if: inside the block, the value is a HealthCheck.
// TODO (uncomment the first line, type the if):
// const first: unknown = Array.isArray(data) ? data[0] : undefined;
// if (isHealthCheck(first)) {
//   console.log('3.2', first.service, first.latencyMs, 'ms');
// }

// TRY 3.2 — change the predicate's return type from `value is HealthCheck` to `boolean`.
// What happens to first.service above?

// STEP 3.3 — use it in filter: the result is typed HealthCheck[].
// TODO (type it):
// if (Array.isArray(data)) {
//   const checks = data.filter(isHealthCheck);
//   console.log('3.3 kept', checks.length, 'of', data.length);
//   for (const check of checks) {
//     console.log('3.3', check.service.padEnd(14), check.status);
//   }
// }

// STEP 3.4 (NICE) — an assertion function: throws if the check fails, narrows if it returns.
// TODO (type it):
// function assertHealthCheck(value: unknown): asserts value is HealthCheck {
//   if (!isHealthCheck(value)) {
//     throw new Error(`not a health check: ${JSON.stringify(value)}`);
//   }
// }
// TODO (uncomment):
// const second: unknown = Array.isArray(data) ? data[1] : undefined;
// try {
//   assertHealthCheck(second);
//   console.log('3.4', second.service); // only reached if the assertion passed
// } catch (error) {
//   console.log('3.4', error instanceof Error ? error.message : error);
// }

// TRY 3.5 — a predicate is a promise you make to the checker. It believes you, even when you lie:
// function isHealthCheckLie(value: unknown): value is HealthCheck {
//   return true;
// }

// Keeps lint quiet until you use `data`. Delete this line when you are done.
void data;
