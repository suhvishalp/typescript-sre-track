/**
 * Module 02 · Code-along 3 — unknown at the boundary, type guards
 *
 * Run it:    npm run lab -- 02 walk 3
 * Check it:  npm run typecheck
 */

// Given: health endpoint bodies, exactly as text arrives from the network.
const rawBodies = [
  '{"status":"ok","version":"1.4.2","checks":{"db":"ok","cache":"ok"}}',
  '{"status":"degraded","version":"1.4.2","checks":{"db":"ok","cache":"down"}}',
  '{"status":"ok"}',
  '<html>502 Bad Gateway</html>',
];
console.log('given:', rawBodies.length, 'bodies');

// STEP 3.1 — JSON.parse returns `any`. Store it as `unknown` instead.
// TODO: const loose = JSON.parse(rawBodies[0] ?? ''); hover it.
//       Log '3.1 typo compiles:', loose.stauts   (yes, misspelled on purpose)
// TODO: const body: unknown = JSON.parse(rawBodies[0] ?? ''); log '3.1', typeof body.

// TRY 3.1 — uncomment: use an unknown value without checking it.
// console.log(body.status);

// STEP 3.2 — Type guards turn a runtime check into a type.
// TODO: type HealthStatus = 'ok' | 'degraded' | 'down';
//       interface HealthBody { status: HealthStatus; version: string; checks: Record<string, string> }
// TODO: function isRecord(value: unknown): value is Record<string, unknown>
//       (an object, not null, not an array)
// TODO: function isHealthBody(value: unknown): value is HealthBody
//       (isRecord, status is one of the three, version is a string,
//        checks is a record whose values are all strings)
//       Log '3.2', isHealthBody(body), isHealthBody({ status: 'ok' }).

// STEP 3.3 — One safe entry point: text in, a trusted value or a reason out.
// TODO: function parseHealth(text: string): HealthBody | string
//       try JSON.parse into `let data: unknown`; on error return
//       `invalid JSON (${error instanceof Error ? error.name : 'unknown'})`.
//       Return data if isHealthBody(data), else 'unexpected shape'.
// TODO: loop over rawBodies; if the result is a string log '3.3 rejected:', result,
//       else log '3.3', result.status, result.version, result.checks.

export {};
