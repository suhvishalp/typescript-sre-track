/**
 * Session 01 · Code-along 2 — The same script in TypeScript  (trainer's finished version)
 *
 * Run it:    npm run lab -- 01 walk 2
 * Check it:  npm run typecheck
 */

// STEP 2.4 — describe the data once; the checker holds every line to it.
interface HealthCheck {
  service: string;
  status: number;
  latencyMs: number;
}

const checks: HealthCheck[] = [
  { service: 'checkout-api', status: 200, latencyMs: 123 },
  { service: 'inventory-api', status: 200, latencyMs: 412 },
  { service: 'payments-api', status: 503, latencyMs: 87 },
];

// Extra allowance while a service warms up after a deploy, from the environment.
// Environment variables are always strings, so convert on purpose.
const warmupMs = Number(process.env.WARMUP_MS ?? '0');
const slowAfterMs = warmupMs + 300;

console.log('2 slow after:', slowAfterMs, 'ms');
for (const check of checks) {
  const down = check.status >= 500;
  const slow = check.latencyMs > slowAfterMs;
  const verdict = down ? 'DOWN' : slow ? 'SLOW' : 'OK';
  console.log(
    '2',
    check.service.padEnd(14),
    String(check.latencyMs).padStart(4),
    'ms',
    verdict,
  );
}
