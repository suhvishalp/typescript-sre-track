// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
/**
 * Session 06 · Mini challenge — the capacity report
 *
 * Run it:    npm run lab -- 06 demo
 * Build it:  npx tsc -p sessions/06-foundations-workshop/workspace
 *            node sessions/06-foundations-workshop/workspace/dist/demo.js
 *
 * TODO 5 — submit a working build. A teammate wrote this report with the checker switched off
 * (the two lines at the top). tsx runs it anyway. Delete those two lines, then fix the three
 * compile errors with narrowing (no `as`, no `!`), until the build prints nothing and the
 * built demo prints the report.
 */
import {
  type Availability,
  type BurnRate,
  type DiskSample,
  type RequestCounts,
  DEFAULT_POLICY,
  availability,
  burnRate,
  daysUntilFull,
  errorBudget,
} from './capacity.js';

type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';

interface ServiceStats {
  service: ServiceName;
  last30Days: RequestCounts;
  badMinutes: number;
  lastHour: RequestCounts;
}

interface Disk {
  name: string;
  sizeGb: number;
  samples: readonly DiskSample[];
}

const stats: readonly ServiceStats[] = [
  {
    service: 'checkout-api',
    last30Days: { total: 1_200_000, failed: 600 },
    badMinutes: 12,
    lastHour: { total: 50_000, failed: 350 },
  },
  {
    service: 'inventory-api',
    last30Days: { total: 800_000, failed: 1_200 },
    badMinutes: 51,
    lastHour: { total: 30_000, failed: 450 },
  },
  {
    service: 'payments-api',
    last30Days: { total: 400_000, failed: 280 },
    badMinutes: 20,
    lastHour: { total: 0, failed: 0 },
  },
];

const disks: readonly Disk[] = [
  {
    name: 'postgres-data',
    sizeGb: 500,
    samples: [
      { at: '2026-12-01T00:00:00.000Z', usedGb: 300 },
      { at: '2026-12-06T00:00:00.000Z', usedGb: 322 },
      { at: '2026-12-11T00:00:00.000Z', usedGb: 350 },
    ],
  },
  {
    name: 'logs',
    sizeGb: 200,
    samples: [
      { at: '2026-12-01T00:00:00.000Z', usedGb: 120 },
      { at: '2026-12-11T00:00:00.000Z', usedGb: 120 },
    ],
  },
];

function formatAvailability(result: Availability): string {
  if (result.kind === 'invalid') return `invalid (${result.reason})`;
  return `${result.percent.toFixed(3)}%`;
}

function formatBurn(result: BurnRate): string {
  if (result.kind === 'no-traffic') return 'no traffic';
  if (result.kind === 'invalid') return `invalid (${result.reason})`;
  switch (result.alert) {
    case 'page':
      return `${result.rate.toFixed(1)}x PAGE`;
    case 'none':
      return `${result.rate.toFixed(1)}x ok`;
    default: {
      const unhandled: never = result.alert;
      return unhandled;
    }
  }
}

console.log(
  `capacity report · ${DEFAULT_POLICY.windowDays}-day window · objective ${DEFAULT_POLICY.objective}%`,
);
for (const { service, last30Days, badMinutes, lastHour } of stats) {
  const budget = errorBudget(badMinutes);
  console.log(
    service.padEnd(14),
    formatAvailability(availability(last30Days)).padEnd(9),
    `budget ${budget.remainingMinutes.toFixed(1)} of ${budget.allowedMinutes.toFixed(1)} min`,
    `(${budget.remainingPercent.toFixed(0)}%)${budget.exhausted ? ' EXHAUSTED' : ''}`,
    `· burn ${formatBurn(burnRate(lastHour))}`,
  );
}
for (const disk of disks) {
  const days = daysUntilFull(disk.sizeGb, disk.samples);
  console.log(
    `disk ${disk.name.padEnd(14)}`,
    `full in ${days.toFixed(1)} days`,
  );
}
