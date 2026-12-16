import { readFileSync } from 'node:fs';
import { alertFor, type CheckResult } from './alerts.js';
import { parseMonitorConfig } from './config.js';

for (const name of ['monitor.json', 'monitor-broken.json']) {
  const text = readFileSync(
    new URL(`../fixtures/${name}`, import.meta.url),
    'utf8',
  );
  const result = parseMonitorConfig(JSON.parse(text));
  if (result.ok) {
    console.log(`${name}: ok, ${result.value.targets.length} targets`);
    for (const target of result.value.targets) {
      console.log(
        `  ${target.name} every ${target.intervalSeconds}s, timeout ${target.timeoutMs}ms`,
      );
    }
  } else {
    console.log(`${name}: ${result.error.length} errors`);
    for (const error of result.error) console.log(`  - ${error}`);
  }
}

const results: CheckResult[] = [
  { kind: 'up', service: 'checkout-api', latencyMs: 123 },
  { kind: 'up', service: 'checkout-api', latencyMs: 450 },
  {
    kind: 'degraded',
    service: 'inventory-api',
    latencyMs: 80,
    failingChecks: ['cache'],
  },
  { kind: 'down', service: 'payments-api', reason: 'connection refused' },
  { kind: 'timeout', service: 'payments-api', timeoutMs: 1000 },
];
for (const result of results) {
  const alert = alertFor(result);
  console.log(`[${alert.severity.padEnd(7)}] ${alert.message}`);
}
