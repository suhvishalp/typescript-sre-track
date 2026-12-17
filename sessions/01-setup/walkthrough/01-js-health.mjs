/**
 * Session 01 · Code-along 1 — JavaScript runs whatever you give it
 *
 * Run it:   npm run lab -- 01 walk 1
 * Then:     WARMUP_MS=50 npm run lab -- 01 walk 1
 *           (PowerShell: $env:WARMUP_MS='50'; npm run lab -- 01 walk 1)
 *
 * This file is plain JavaScript and is already complete: you don't type anything.
 * Read it, predict what it prints, then run it.
 * It has two bugs. Node will not warn you about either of them.
 */

// STEP 1.1 — three health-check results, as a monitoring script might collect them.
const checks = [
  { service: 'checkout-api', status: 200, latencyMs: 123 },
  { service: 'inventory-api', status: 200, latencyMs: 412 },
  { service: 'payments-api', status: 503, latencyMs: 87 },
];

// Extra allowance while a service warms up after a deploy, from the environment.
const warmupMs = process.env.WARMUP_MS ?? 0;
const slowAfterMs = warmupMs + 300;

// STEP 1.2 — classify each check: DOWN on a 5xx, SLOW above the threshold, otherwise OK.
console.log('1 slow after:', slowAfterMs, 'ms');
for (const check of checks) {
  const down = check.status >= 500;
  const slow = check.latencyMS > slowAfterMs;
  const verdict = down ? 'DOWN' : slow ? 'SLOW' : 'OK';
  console.log(
    '1',
    check.service.padEnd(14),
    String(check.latencyMs).padStart(4),
    'ms',
    verdict,
  );
}
