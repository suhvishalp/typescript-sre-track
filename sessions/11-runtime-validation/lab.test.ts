import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { typeErrors } from '../../tools/type-check.js';
import { parseOnCallConfig } from './src/config.js';
import { formatPath, handleWebhook, parseWebhook } from './src/webhook.js';

function fixture(name: string): unknown {
  const file = path.join(import.meta.dirname, 'fixtures', name);
  return JSON.parse(readFileSync(file, 'utf8'));
}

/** A valid webhook with one firing alert; tests break one field at a time. */
function webhook(alertOverrides: Record<string, unknown> = {}): unknown {
  return {
    version: '4',
    status: 'firing',
    alerts: [
      {
        status: 'firing',
        labels: {
          alertname: 'HighErrorRate',
          service: 'checkout-api',
          severity: 'critical',
        },
        startsAt: '2026-12-17T13:02:00.000Z',
        ...alertOverrides,
      },
    ],
  };
}

describe('Task 1 · parseWebhook (Zod)', () => {
  test('formatPath turns a Zod path into alerts[2].labels.severity', () => {
    expect(formatPath(['alerts', 2, 'labels', 'severity'])).toBe(
      'alerts[2].labels.severity',
    );
    expect(formatPath(['version'])).toBe('version');
    expect(formatPath([0, 'status'])).toBe('[0].status');
    expect(formatPath([])).toBe('(root)');
  });

  test('accepts a real Alertmanager payload, drops unknown keys and fills in defaults', () => {
    const result = parseWebhook(fixture('webhook-firing.json'));
    expect(result.ok).toBe(true);
    expect(result).toMatchObject({
      value: { version: '4', status: 'firing' },
    });
    if (!result.ok) return;
    expect(Object.keys(result.value).sort()).toEqual([
      'alerts',
      'status',
      'version',
    ]);
    expect(result.value.alerts).toHaveLength(3);
    expect(result.value.alerts[1]).toEqual({
      status: 'firing',
      labels: {
        alertname: 'LatencyP95High',
        service: 'payments-api',
        severity: 'warning',
      },
      annotations: {},
      startsAt: '2026-12-17T13:04:30.000Z',
    });
  });

  test('rejects an unknown severity with its path', () => {
    const body = fixture('webhook-firing.json') as {
      alerts: { labels: Record<string, string> }[];
    };
    const third = body.alerts[2];
    if (third) third.labels.severity = 'page';
    expect(parseWebhook(body)).toEqual({
      ok: false,
      error: [
        'alerts[2].labels.severity: Invalid option: expected one of "critical"|"warning"',
      ],
    });
  });

  test('reports every problem in the malformed fixture, not just the first', () => {
    expect(parseWebhook(fixture('webhook-malformed.json'))).toEqual({
      ok: false,
      error: [
        'version: Invalid input: expected "4"',
        'alerts[0].labels.alertname: Invalid input: expected string, received undefined',
        'alerts[1].labels.service: Invalid option: expected one of "checkout-api"|"inventory-api"|"payments-api"',
        'alerts[2].labels.severity: Invalid option: expected one of "critical"|"warning"',
        'alerts[2].startsAt: Invalid ISO datetime',
      ],
    });
  });

  test('rejects wrong statuses, bad timestamps, empty alert names and empty alert lists', () => {
    expect(parseWebhook(webhook({ status: 'pending' }))).toEqual({
      ok: false,
      error: [
        'alerts[0].status: Invalid option: expected one of "firing"|"resolved"',
      ],
    });
    expect(parseWebhook(webhook({ endsAt: '17/12/2026 14:00' }))).toEqual({
      ok: false,
      error: ['alerts[0].endsAt: Invalid ISO datetime'],
    });
    expect(
      parseWebhook(
        webhook({
          labels: {
            alertname: '',
            service: 'checkout-api',
            severity: 'critical',
          },
        }),
      ),
    ).toEqual({
      ok: false,
      error: [
        'alerts[0].labels.alertname: Too small: expected string to have >=1 characters',
      ],
    });
    expect(
      parseWebhook({ version: '4', status: 'resolved', alerts: [] }),
    ).toEqual({
      ok: false,
      error: ['alerts: Too small: expected array to have >=1 items'],
    });
  });

  test('rejects bodies that are not objects at all', () => {
    expect(parseWebhook('firing')).toEqual({
      ok: false,
      error: ['(root): Invalid input: expected object, received string'],
    });
    expect(parseWebhook(null)).toEqual({
      ok: false,
      error: ['(root): Invalid input: expected object, received null'],
    });
  });
});

describe('Task 2 · handleWebhook', () => {
  test('202: firing alerts become incident drafts, resolved ones are ignored', () => {
    expect(handleWebhook(fixture('webhook-firing.json'))).toEqual({
      status: 202,
      body: {
        accepted: 2,
        ignored: 1,
        drafts: [
          {
            service: 'checkout-api',
            title: 'HighErrorRate: 5xx rate above 2% for 5 minutes',
            severity: 'critical',
            openedAt: '2026-12-17T13:02:00.000Z',
            tags: ['alertname:HighErrorRate'],
          },
          {
            service: 'payments-api',
            title: 'LatencyP95High',
            severity: 'major',
            openedAt: '2026-12-17T13:04:30.000Z',
            tags: ['alertname:LatencyP95High'],
          },
        ],
      },
    });
  });

  test('400: a malformed payload returns the list of problems', () => {
    expect(handleWebhook(webhook({ startsAt: 'yesterday' }))).toEqual({
      status: 400,
      body: { errors: ['alerts[0].startsAt: Invalid ISO datetime'] },
    });
  });
});

describe('Task 3 · parseOnCallConfig (hand-written guards)', () => {
  test('accepts a valid config', () => {
    expect(parseOnCallConfig(fixture('oncall.json'))).toEqual({
      ok: true,
      value: {
        team: 'payments-core',
        escalationMinutes: 15,
        services: ['checkout-api', 'payments-api'],
      },
    });
  });

  test('collects every problem, with a path for each bad list item', () => {
    expect(parseOnCallConfig(fixture('oncall-broken.json'))).toEqual({
      ok: false,
      error: [
        'team: expected a non-empty string',
        'escalationMinutes: expected a positive integer',
        'services[1]: expected one of checkout-api | inventory-api | payments-api',
        'services[2]: expected one of checkout-api | inventory-api | payments-api',
      ],
    });
  });

  test('rejects missing fields, empty lists and non-objects', () => {
    expect(parseOnCallConfig({ team: 'sre', escalationMinutes: 2.5 })).toEqual({
      ok: false,
      error: [
        'escalationMinutes: expected a positive integer',
        'services: expected a non-empty array',
      ],
    });
    expect(
      parseOnCallConfig({ team: 'sre', escalationMinutes: 5, services: [] }),
    ).toEqual({ ok: false, error: ['services: expected a non-empty array'] });
    expect(parseOnCallConfig(['team'])).toEqual({
      ok: false,
      error: ['(root): expected an object'],
    });
  });
});

describe('Types · the compiler sees what the validator checked', () => {
  test('Webhook is derived from the schema: literal unions, not string', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `
import type { Webhook } from './src/webhook.js';
type Alert = Webhook['alerts'][number];
const ok1: Alert['labels']['severity'] = 'critical';
const ok2: Alert['status'] = 'resolved';
const ok3: Webhook['version'] = '4';
const bad1: Alert['labels']['severity'] = 'page';
const bad2: Alert['labels']['service'] = 'search-api';
const bad3: Webhook['version'] = '3';
export { ok1, ok2, ok3, bad1, bad2, bad3 };
`,
    );
    expect(errors.map((e) => [e.line, e.code])).toEqual([
      [7, 2322],
      [8, 2322],
      [9, 2322],
    ]);
  });

  test('parse results are not any: unchecked or wrongly-typed use is a compile error', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `
import { parseWebhook } from './src/webhook.js';
import { parseOnCallConfig } from './src/config.js';
const body: unknown = JSON.parse('{}');
const webhook = parseWebhook(body);
const config = parseOnCallConfig(body);
webhook.value;
if (webhook.ok) {
  const status: number = webhook.value.status;
  const startsAt: string = webhook.value.alerts[0]?.startsAt ?? '';
  void [status, startsAt];
}
if (config.ok) {
  config.value.escalationMinutes.toUpperCase();
  const first: string = config.value.services[0] ?? 'checkout-api';
  void first;
}
parseWebhook(42);
parseOnCallConfig('anything at all');
`,
    );
    expect(errors.map((e) => [e.line, e.code])).toEqual([
      [7, 2339],
      [9, 2322],
      [14, 2339],
    ]);
  });
});
