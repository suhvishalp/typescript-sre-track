// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
/**
 * Session 01 · Code-along 2 — The same script in TypeScript
 *
 * Run it:    npm run lab -- 01 walk 2
 * Check it:  npm run typecheck
 *
 * This is code-along 1 copied into a .ts file, bugs and all.
 * The two lines at the very top switch the type checker OFF for this file.
 *
 * STEP 2.1 — delete the two lines at the top of this file. Watch the editor underline the bugs in red.
 * STEP 2.2 — run it: npm run lab -- 01 walk 2. Does it still run? Is the output still wrong?
 * STEP 2.3 — run npm run typecheck and read each error: file, line, code (TSxxxx) and message.
 * STEP 2.4 — fix the bugs with the trainer:
 *   - add an interface HealthCheck { service: string; status: number; latencyMs: number }
 *     and annotate the array: const checks: HealthCheck[] = [ ... ]
 *   - fix the misspelt property
 *   - convert the environment variable on purpose: Number(process.env.WARMUP_MS ?? '0')
 *   Run it again, and run npm run typecheck: it should print nothing.
 */

const checks = [
  { service: 'checkout-api', status: 200, latencyMs: 123 },
  { service: 'inventory-api', status: 200, latencyMs: 412 },
  { service: 'payments-api', status: 503, latencyMs: 87 },
];

// Extra allowance while a service warms up after a deploy, from the environment.
const warmupMs = process.env.WARMUP_MS ?? 0;
const slowAfterMs = warmupMs + 300;

console.log('2 slow after:', slowAfterMs, 'ms');
for (const check of checks) {
  const down = check.status >= 500;
  const slow = check.latencyMS > slowAfterMs;
  const verdict = down ? 'DOWN' : slow ? 'SLOW' : 'OK';
  console.log(
    '2',
    check.service.padEnd(14),
    String(check.latencyMs).padStart(4),
    'ms',
    verdict,
  );
}
