import { describe, expect, test } from 'vitest';
import { alertFor, assertNever, type CheckResult } from './src/alerts.js';
import { parseMonitorConfig } from './src/config.js';

const target = {
  name: 'checkout-api',
  url: 'http://localhost:4020/services/checkout-api/health',
  intervalSeconds: 30,
  timeoutMs: 2000,
};

describe('parseMonitorConfig', () => {
  test('accepts a valid config and keeps only the known fields', () => {
    const result = parseMonitorConfig({
      targets: [
        { ...target, owner: 'team-cart' },
        {
          name: 'payments-api',
          url: 'https://payments.internal.example/health',
          intervalSeconds: 15,
          timeoutMs: 1000,
        },
      ],
      comment: 'ignored',
    });
    expect(result).toEqual({
      ok: true,
      value: {
        targets: [
          target,
          {
            name: 'payments-api',
            url: 'https://payments.internal.example/health',
            intervalSeconds: 15,
            timeoutMs: 1000,
          },
        ],
      },
    });
  });

  test.each([
    ['null', null],
    ['an array', []],
    ['a string', '{"targets":[]}'],
  ])('rejects %s as the whole config', (_label, input) => {
    expect(parseMonitorConfig(input)).toEqual({
      ok: false,
      error: ['config: expected an object'],
    });
  });

  test('requires targets to be a non-empty array', () => {
    expect(parseMonitorConfig({})).toEqual({
      ok: false,
      error: ['targets: expected an array'],
    });
    expect(parseMonitorConfig({ targets: [] })).toEqual({
      ok: false,
      error: ['targets: expected at least one target'],
    });
  });

  test('collects every error from every target, in order', () => {
    const result = parseMonitorConfig({
      targets: [
        target,
        'checkout-api',
        {
          name: '',
          url: 'ftp://files.example',
          intervalSeconds: '60',
          timeoutMs: 1.5,
        },
        {
          ...target,
          name: 'payments-api',
          intervalSeconds: 2,
          timeoutMs: 2000,
        },
        { ...target, url: 'not a url' },
      ],
    });
    expect(result).toEqual({
      ok: false,
      error: [
        'targets[1]: expected an object',
        'targets[2].name: expected a non-empty string',
        'targets[2].url: expected an http(s) URL',
        'targets[2].intervalSeconds: expected a positive integer',
        'targets[2].timeoutMs: expected a positive integer',
        'targets[3].timeoutMs: must be less than intervalSeconds * 1000',
        'targets[4].name: duplicate name "checkout-api"',
        'targets[4].url: expected an http(s) URL',
      ],
    });
  });

  test('timeout must be strictly below the interval', () => {
    const at = (timeoutMs: number) =>
      parseMonitorConfig({
        targets: [{ ...target, intervalSeconds: 1, timeoutMs }],
      });
    expect(at(999).ok).toBe(true);
    expect(at(1000)).toEqual({
      ok: false,
      error: ['targets[0].timeoutMs: must be less than intervalSeconds * 1000'],
    });
  });

  test.each([
    ['zero', 0],
    ['negative', -5],
    ['NaN', Number.NaN],
    ['missing', undefined],
  ])('rejects a %s intervalSeconds', (_label, intervalSeconds) => {
    expect(
      parseMonitorConfig({ targets: [{ ...target, intervalSeconds }] }),
    ).toEqual({
      ok: false,
      error: ['targets[0].intervalSeconds: expected a positive integer'],
    });
  });
});

describe('alertFor', () => {
  test.each<[CheckResult, ReturnType<typeof alertFor>]>([
    [
      { kind: 'up', service: 'checkout-api', latencyMs: 123 },
      { severity: 'none', message: 'checkout-api is up (123 ms)' },
    ],
    [
      { kind: 'up', service: 'checkout-api', latencyMs: 299 },
      { severity: 'none', message: 'checkout-api is up (299 ms)' },
    ],
    [
      { kind: 'up', service: 'checkout-api', latencyMs: 300 },
      {
        severity: 'warning',
        message: 'checkout-api is slow: 300 ms (target 300 ms)',
      },
    ],
    [
      {
        kind: 'degraded',
        service: 'inventory-api',
        latencyMs: 80,
        failingChecks: ['cache', 'db'],
      },
      { severity: 'warning', message: 'inventory-api is degraded: cache, db' },
    ],
    [
      { kind: 'down', service: 'payments-api', reason: 'connection refused' },
      { severity: 'page', message: 'payments-api is down: connection refused' },
    ],
    [
      { kind: 'timeout', service: 'payments-api', timeoutMs: 1000 },
      { severity: 'page', message: 'payments-api timed out after 1000 ms' },
    ],
  ])('%o', (result, expected) => {
    expect(alertFor(result)).toEqual(expected);
  });

  test('assertNever throws if an unexpected value slips through at runtime', () => {
    expect(() => assertNever('maintenance' as never)).toThrow('maintenance');
  });
});
