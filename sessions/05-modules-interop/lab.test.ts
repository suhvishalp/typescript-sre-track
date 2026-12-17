import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, test } from 'vitest';
import { typeErrors } from '../../tools/type-check.js';

const dir = import.meta.dirname;
const libDir = path.join(dir, 'src', 'lib');

// The library starts as JavaScript, which has no types: a normal import of it would be TS7016 and
// break the typecheck. So the behaviour tests load it with a dynamic import and state the API they
// expect here. The compile-time checks further down use typeErrors() instead.
interface Alert {
  service: string;
  severity: string;
  message: string;
  incidentId?: string;
}
interface Receipt {
  status: string;
  dedupKey: string;
  severity: string;
  summary: string;
}
interface OpsLibrary {
  parseDuration(text: string): number | undefined;
  formatDuration(ms: number): string;
  p95(samples: number[]): number;
  breaches(
    services: { name: string; samples: number[] }[],
    limit: string,
  ): string[];
  formatAlert(alert: Alert): string;
  pageFor(alert: Alert, routingKey: string): Receipt | undefined;
}

async function loadLibrary(): Promise<OpsLibrary> {
  const url = pathToFileURL(path.join(libDir, 'index.js')).href;
  return (await import(url)) as OpsLibrary;
}

const alert: Alert = {
  service: 'inventory-api',
  severity: 'major',
  message: 'p95 412ms over SLO 300ms',
  incidentId: 'INC-1001',
};

describe('behaviour: the same results before and after the conversion', () => {
  test('parseDuration and formatDuration', async () => {
    const lib = await loadLibrary();
    expect(lib.parseDuration('250ms')).toBe(250);
    expect(lib.parseDuration('30s')).toBe(30_000);
    expect(lib.parseDuration(' 5m ')).toBe(300_000);
    expect(lib.parseDuration('1h')).toBe(3_600_000);
    expect(lib.parseDuration('5 minutes')).toBeUndefined();
    expect(lib.formatDuration(950)).toBe('950ms');
    expect(lib.formatDuration(1500)).toBe('1.5s');
    expect(lib.formatDuration(90_000)).toBe('1.5m');
  });

  test('p95 uses the nearest-rank method and returns 0 for no samples', async () => {
    const lib = await loadLibrary();
    expect(lib.p95([])).toBe(0);
    expect(lib.p95([412])).toBe(412);
    expect(lib.p95([380, 412, 395, 290, 405])).toBe(412);
    const twenty = Array.from({ length: 20 }, (_, i) => 20 - i);
    expect(lib.p95(twenty)).toBe(19);
  });

  test("p95 doesn't reorder the caller's array (task 3's bug)", async () => {
    const lib = await loadLibrary();
    const samples = [380, 412, 395, 290, 405];
    lib.p95(samples);
    expect(samples).toEqual([380, 412, 395, 290, 405]);
  });

  test('breaches lists the services over the limit, and rejects a bad limit', async () => {
    const lib = await loadLibrary();
    const fleet = [
      { name: 'checkout-api', samples: [120, 135, 128, 210, 119] },
      { name: 'inventory-api', samples: [380, 412, 395, 290, 405] },
      { name: 'payments-api', samples: [88, 92, 87, 95, 101] },
    ];
    expect(lib.breaches(fleet, '300ms')).toEqual(['inventory-api']);
    expect(lib.breaches(fleet, '100ms')).toEqual([
      'checkout-api',
      'inventory-api',
      'payments-api',
    ]);
    expect(() => lib.breaches(fleet, 'soon')).toThrow('not a duration: soon');
  });

  test('formatAlert and pageFor', async () => {
    const lib = await loadLibrary();
    expect(lib.formatAlert(alert)).toBe(
      '[MAJOR] inventory-api: p95 412ms over SLO 300ms (INC-1001)',
    );
    expect(
      lib.formatAlert({
        ...alert,
        severity: 'critical',
        incidentId: undefined,
      }),
    ).toBe('[CRITICAL] inventory-api: p95 412ms over SLO 300ms');
    const receipt = lib.pageFor(alert, 'rk_inventory');
    expect(receipt).toMatchObject({
      status: 'queued',
      severity: 'error',
      summary: '[MAJOR] inventory-api: p95 412ms over SLO 300ms (INC-1001)',
    });
    expect(receipt?.dedupKey).toMatch(/^rk_inventory-\d+$/);
    expect(lib.pageFor({ ...alert, severity: 'minor' }, 'rk_inventory')).toBe(
      undefined,
    );
  });
});

describe('structure: the library is TypeScript, the vendor SDK is described', () => {
  test('src/lib has no .js files left', () => {
    const leftovers = readdirSync(libDir).filter((name) =>
      name.endsWith('.js'),
    );
    expect(leftovers).toEqual([]);
  });

  test('src/vendor keeps pager.js and has a pager.d.ts next to it', () => {
    expect(existsSync(path.join(dir, 'src', 'vendor', 'pager.js'))).toBe(true);
    expect(existsSync(path.join(dir, 'src', 'vendor', 'pager.d.ts'))).toBe(
      true,
    );
  });
});

describe('types: the checker enforces the contracts', () => {
  test('types.ts exports ServiceName, Severity, Alert and ServiceLatency', () => {
    const errors = typeErrors(
      dir,
      `
import type { Alert, ServiceLatency, ServiceName, Severity } from './src/lib/types.js';
const ok: Alert = { service: 'checkout-api', severity: 'major', message: 'p95 high' };
const withId: Alert = { ...ok, incidentId: 'INC-1001' };
const latency: ServiceLatency = { name: 'payments-api', samples: [87, 95] };
const service: ServiceName = 'search-api';
const severity: Severity = 'warning';
void [withId, latency, service, severity];
`,
    );
    expect(errors.map((e) => [e.line, e.code])).toEqual([
      [6, 2322],
      [7, 2322],
    ]);
  });

  test('duration.ts: string in, number | undefined out', () => {
    const errors = typeErrors(
      dir,
      `
import { formatDuration, parseDuration } from './src/lib/duration.js';
const maybe: number | undefined = parseDuration('5m');
const text: string = formatDuration(1500);
const sure: number = parseDuration('5m');
parseDuration(300);
void [maybe, text, sure];
`,
    );
    expect(errors.map((e) => [e.line, e.code])).toEqual([
      [5, 2322],
      [6, 2345],
    ]);
  });

  test('thresholds.ts accepts readonly arrays and as const data', () => {
    const errors = typeErrors(
      dir,
      `
import { breaches, p95 } from './src/lib/thresholds.js';
const samples = [380, 412, 395] as const;
const fleet = [{ name: 'inventory-api', samples }] as const;
const worst: number = p95(samples);
const names: readonly string[] = breaches(fleet, '300ms');
breaches([{ name: 'search-api', samples: [1] }], '300ms');
void [worst, names];
`,
    );
    expect(errors.map((e) => [e.line, e.code])).toEqual([[7, 2322]]);
  });

  test('alerts.ts: only our severities, and pageFor may return undefined', () => {
    const errors = typeErrors(
      dir,
      `
import { formatAlert, pageFor } from './src/lib/alerts.js';
formatAlert({ service: 'checkout-api', severity: 'warning', message: 'x' });
const receipt = pageFor({ service: 'checkout-api', severity: 'critical', message: 'x' }, 'rk_checkout');
const key: string = receipt.dedupKey;
void key;
`,
    );
    expect(errors.map((e) => [e.line, e.code])).toEqual([
      [3, 2322],
      [5, 18048],
    ]);
  });

  test('index.ts re-exports the functions and the types', () => {
    const errors = typeErrors(
      dir,
      `
import { breaches, formatAlert, formatDuration, p95, pageFor, parseDuration } from './src/lib/index.js';
import type { Alert, ServiceLatency, ServiceName, Severity } from './src/lib/index.js';
const alert: Alert = { service: 'payments-api', severity: 'minor', message: 'retries rising' };
const latency: ServiceLatency = { name: 'payments-api', samples: [87] };
const names: ServiceName[] = breaches([latency], '300ms');
const severity: Severity = alert.severity;
void [formatAlert, formatDuration, p95, pageFor, parseDuration, names, severity];
`,
    );
    expect(errors).toEqual([]);
  });

  test('pager.d.ts describes the vendor SDK and rejects wrong calls', () => {
    const errors = typeErrors(
      dir,
      `
import { PAGER_API_VERSION, triggerPage } from './src/vendor/pager.js';
import type { PageEvent, PageReceipt } from './src/vendor/pager.js';
const event: PageEvent = { summary: 'p95 high', severity: 'error' };
const receipt: PageReceipt = triggerPage('rk_checkout', event);
const key: string = receipt.dedupKey;
const version: number = PAGER_API_VERSION;
triggerPage('rk_checkout', { summary: 'x', severity: 'major' });
triggerPage('rk_checkout', { severity: 'info' });
triggerPage({ summary: 'x', severity: 'info' });
void [key, version];
`,
    );
    expect(errors.map((e) => [e.line, e.code])).toEqual([
      [8, 2322],
      [9, 2345],
      [10, 2554],
    ]);
  });
});
