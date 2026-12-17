/**
 * Session 05 · Lab demo — the ops library on a small on-call scenario.
 *
 * Run it:  npm run lab -- 05 demo
 *
 * Run it before you start and after you finish: the output must be the same, except the
 * `samples` column, which shows the bug you fix in task 3.
 *
 * The library starts as JavaScript (no types) and ends as TypeScript. A normal import would be
 * TS7016 while it is still JavaScript, so this demo loads it with a dynamic import and states,
 * in OpsLibrary, the API it expects.
 */

interface OpsLibrary {
  parseDuration(text: string): number | undefined;
  formatDuration(ms: number): string;
  p95(samples: number[]): number;
  breaches(
    services: { name: string; samples: number[] }[],
    limit: string,
  ): string[];
  formatAlert(alert: Alert): string;
  pageFor(alert: Alert, routingKey: string): object | undefined;
}

interface Alert {
  service: string;
  severity: string;
  message: string;
  incidentId?: string;
}

const lib = (await import(
  new URL('./lib/index.js', import.meta.url).href
)) as OpsLibrary;

const limit = '300ms';
const fleet = [
  { name: 'checkout-api', samples: [120, 135, 128, 210, 119] },
  { name: 'inventory-api', samples: [380, 412, 395, 290, 405] },
  { name: 'payments-api', samples: [88, 92, 87, 95, 101] },
];

console.log(`SLO limit ${limit} = ${lib.parseDuration(limit)} ms`);
for (const service of fleet) {
  const p95 = lib.formatDuration(lib.p95(service.samples));
  console.log(
    `${service.name.padEnd(14)} p95 ${p95.padEnd(6)} samples ${service.samples.join(' ')}`,
  );
}
console.log('over SLO:', lib.breaches(fleet, limit).join(', '));

const alert: Alert = {
  service: 'inventory-api',
  severity: 'major',
  message: 'p95 412ms over SLO 300ms',
  incidentId: 'INC-1001',
};
console.log(lib.formatAlert(alert));
console.log('paged:', JSON.stringify(lib.pageFor(alert, 'rk_inventory')));
console.log(
  'minor paged:',
  JSON.stringify(lib.pageFor({ ...alert, severity: 'minor' }, 'rk_inventory')),
);
