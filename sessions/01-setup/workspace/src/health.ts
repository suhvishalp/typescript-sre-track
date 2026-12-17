// A small health report for the fleet. Build it with tsc, then run the emitted JavaScript.
// It runs with tsx, but it does not compile yet. The lab README walks you through why.
import { type HealthCheck, formatRow, verdict } from './slo';

const checks: HealthCheck[] = [
  { service: 'checkout-api', status: 200, latencyMs: 123 },
  { service: 'inventory-api', status: 200, latencyMs: 412 },
  { service: 'payments-api', status: 503, latencyMs: 87 },
];

// The latency SLO comes from the environment, with 300 ms as the default.
const sloMs = process.env.SLO_MS ?? 300;

console.log(`health report (SLO ${sloMs} ms)`);
let healthy = 0;
for (const check of checks) {
  const result = verdict(check, sloMs);
  if (result === 'ok') healthy++;
  console.log(formatRow(check, result));
}
console.log(`${healthy} of ${checks.length} healthy`);
