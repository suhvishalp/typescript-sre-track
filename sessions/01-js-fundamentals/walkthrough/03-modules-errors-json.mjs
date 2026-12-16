/**
 * Module 01 · Code-along 3 — ES modules, JSON and errors
 *
 * Run it:  npm run lab -- 01 walk 3
 */

// STEP 3.1 — Import from another module (imports always sit at the top).
// TODO: import the default export isLatencyBreach and the named exports SLO and
//       statusClass from './lib/slo.mjs' (the .mjs ending is required).
//       Log '3.1' with SLO.p95LatencyMs, statusClass(503), isLatencyBreach(420).

// Given: health endpoint bodies as raw text.
const okBody =
  '{"status":"ok","version":"1.4.2","checks":{"db":"ok","cache":"ok"}}';
const brokenBody = '{"status":"ok",';
console.log('given:', okBody.length, brokenBody.length);

// STEP 3.2 — JSON text in, objects out, and back again.
// TODO: const health = JSON.parse(okBody); log '3.2', health.status, health.checks.cache, typeof health.
// TODO: log '3.2' with JSON.stringify({ service: 'checkout-api', up: true }).

// STEP 3.3 — try / catch / finally.
// TODO: write readStatus(body): try { return JSON.parse(body).status }
//       catch (error) { log '3.3 bad body:', error.name, '-', error.message; return 'unknown' }
//       finally { log '3.3 finally runs either way' }
//       Log '3.3 result:' for okBody, then for brokenBody.

// STEP 3.4 — Throw your own error and keep the original as the cause.
// TODO: write checkHealth(service, body) that returns JSON.parse(body), or throws
//       new Error(`health check failed for ${service}`, { cause: error }).
//       Call it with 'payments-api' and brokenBody inside try/catch and log
//       '3.4', error.message, '| cause:', error.cause.name.

// TRY 3.4 — uncomment: what happens when nobody catches the error?
// checkHealth('payments-api', brokenBody);
