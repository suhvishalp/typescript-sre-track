import { describe, expect, test } from 'vitest';
import type { LogEntry } from './src/log.js';
import { Registry } from './src/metrics.js';
import { percentile, sloReport } from './src/slo.js';

function entry(status: number, durationMs: number): LogEntry {
  return {
    timestamp: '2026-12-16T09:00:01.120Z',
    service: 'checkout-api',
    method: 'GET',
    path: '/cart',
    status,
    durationMs,
    requestId: 'req-7f3a',
  };
}

const targets = { latencyTargetMs: 300, availabilityTarget: 0.999 };

describe('Registry: counters', () => {
  test('an unused counter renders HELP, TYPE and a zero sample', () => {
    const registry = new Registry();
    registry.counter('checks_total', 'Health checks run.');
    expect(registry.render()).toBe(
      '# HELP checks_total Health checks run.\n' +
        '# TYPE checks_total counter\n' +
        'checks_total 0\n',
    );
  });

  test('inc adds 1 by default, or the given amount', () => {
    const registry = new Registry();
    const checks = registry.counter('checks_total', 'Health checks run.');
    checks.inc();
    checks.inc({}, 4);
    expect(checks.get()).toBe(5);
    expect(registry.render()).toContain('\nchecks_total 5\n');
  });

  test('labels are sorted by name and each label set is its own series', () => {
    const registry = new Registry();
    const requests = registry.counter('http_requests_total', 'HTTP requests.');
    requests.inc({ service: 'checkout-api', code: '200' });
    requests.inc({ code: '200', service: 'checkout-api' });
    requests.inc({ service: 'payments-api', code: '503' });
    expect(requests.get({ service: 'checkout-api', code: '200' })).toBe(2);
    expect(requests.get({ service: 'inventory-api', code: '200' })).toBe(0);
    expect(registry.render()).toBe(
      '# HELP http_requests_total HTTP requests.\n' +
        '# TYPE http_requests_total counter\n' +
        'http_requests_total{code="200",service="checkout-api"} 2\n' +
        'http_requests_total{code="503",service="payments-api"} 1\n',
    );
  });

  test('label values and help text are escaped', () => {
    const registry = new Registry();
    const errors = registry.counter(
      'errors_total',
      'Errors, by "reason".\nSee runbook \\ops.',
    );
    errors.inc({ reason: 'said "no"\nthen \\quit' });
    expect(registry.render()).toBe(
      '# HELP errors_total Errors, by "reason".\\nSee runbook \\\\ops.\n' +
        '# TYPE errors_total counter\n' +
        'errors_total{reason="said \\"no\\"\\nthen \\\\quit"} 1\n',
    );
  });

  test('counters only go up', () => {
    const counter = new Registry().counter('restarts_total', 'Restarts.');
    expect(() => counter.inc({}, -1)).toThrow(RangeError);
    expect(() => counter.inc({}, Number.NaN)).toThrow(RangeError);
    expect(counter.get()).toBe(0);
  });
});

describe('Registry: histograms', () => {
  test('buckets are cumulative, with +Inf, _sum and _count', () => {
    const registry = new Registry();
    const latency = registry.histogram(
      'http_request_duration_ms',
      'Request duration.',
      [100, 300, 1000],
    );
    for (const ms of [40, 100, 101, 250, 300, 999, 5000]) latency.observe(ms);
    expect(registry.render()).toBe(
      '# HELP http_request_duration_ms Request duration.\n' +
        '# TYPE http_request_duration_ms histogram\n' +
        'http_request_duration_ms_bucket{le="100"} 2\n' +
        'http_request_duration_ms_bucket{le="300"} 5\n' +
        'http_request_duration_ms_bucket{le="1000"} 6\n' +
        'http_request_duration_ms_bucket{le="+Inf"} 7\n' +
        'http_request_duration_ms_sum 6790\n' +
        'http_request_duration_ms_count 7\n',
    );
  });

  test('an empty histogram renders zeros, and fractional bounds print as numbers', () => {
    const registry = new Registry();
    registry.histogram('job_seconds', 'Job duration.', [0.5, 2.5]);
    expect(registry.render()).toBe(
      '# HELP job_seconds Job duration.\n' +
        '# TYPE job_seconds histogram\n' +
        'job_seconds_bucket{le="0.5"} 0\n' +
        'job_seconds_bucket{le="2.5"} 0\n' +
        'job_seconds_bucket{le="+Inf"} 0\n' +
        'job_seconds_sum 0\n' +
        'job_seconds_count 0\n',
    );
  });

  test('buckets must be non-empty, finite and strictly increasing', () => {
    const registry = new Registry();
    expect(() => registry.histogram('a_ms', 'A.', [])).toThrow();
    expect(() => registry.histogram('b_ms', 'B.', [300, 100])).toThrow();
    expect(() => registry.histogram('c_ms', 'C.', [100, 100])).toThrow();
    expect(() => registry.histogram('d_ms', 'D.', [100, Infinity])).toThrow();
  });
});

describe('Registry: the whole page', () => {
  test('metrics render in registration order; an empty registry renders nothing', () => {
    expect(new Registry().render()).toBe('');
    const registry = new Registry();
    const latency = registry.histogram('latency_ms', 'Latency.', [300]);
    const checks = registry.counter('checks_total', 'Checks.');
    latency.observe(120);
    checks.inc({ service: 'inventory-api' });
    expect(registry.render()).toBe(
      '# HELP latency_ms Latency.\n' +
        '# TYPE latency_ms histogram\n' +
        'latency_ms_bucket{le="300"} 1\n' +
        'latency_ms_bucket{le="+Inf"} 1\n' +
        'latency_ms_sum 120\n' +
        'latency_ms_count 1\n' +
        '# HELP checks_total Checks.\n' +
        '# TYPE checks_total counter\n' +
        'checks_total{service="inventory-api"} 1\n',
    );
  });

  test('invalid or duplicate metric names are rejected', () => {
    const registry = new Registry();
    registry.counter('checks_total', 'Checks.');
    expect(() => registry.counter('checks_total', 'Again.')).toThrow();
    expect(() => registry.counter('checks-total', 'Dash.')).toThrow();
    expect(() => registry.counter('5xx_total', 'Digit first.')).toThrow();
  });
});

describe('percentile (nearest rank)', () => {
  const oneTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
  test.each([
    { label: 'a single value', values: [42], p: 95, expected: 42 },
    {
      label: 'an unsorted list',
      values: [300, 100, 200],
      p: 50,
      expected: 200,
    },
    { label: '1..10', values: oneTo(10), p: 95, expected: 10 },
    { label: '1..10', values: oneTo(10), p: 90, expected: 9 },
    { label: '1..20', values: oneTo(20), p: 95, expected: 19 },
    { label: '1..1000', values: oneTo(1000), p: 99.9, expected: 999 },
  ])('$label: p$p is $expected', ({ values, p, expected }) => {
    expect(percentile(values, p)).toBe(expected);
  });

  test('does not reorder the caller array, and returns null for no data', () => {
    const values = [300, 100, 200];
    percentile(values, 95);
    expect(values).toEqual([300, 100, 200]);
    expect(percentile([], 95)).toBeNull();
  });

  test('rejects p outside (0, 100]', () => {
    expect(() => percentile([1], 0)).toThrow(RangeError);
    expect(() => percentile([1], 101)).toThrow(RangeError);
  });
});

describe('sloReport', () => {
  test('a healthy window meets the SLO', () => {
    const entries = [
      entry(200, 120),
      entry(201, 80),
      entry(304, 30),
      entry(200, 250),
    ];
    expect(sloReport(entries, targets)).toEqual({
      total: 4,
      errors: 0,
      errorRate: 0,
      availability: 1,
      p95Ms: 250,
      latencyMet: true,
      availabilityMet: true,
      met: true,
    });
  });

  test('only 5xx count as errors; 4xx are the client’s problem', () => {
    const entries = [
      entry(404, 10),
      entry(429, 10),
      entry(500, 10),
      entry(200, 10),
    ];
    const report = sloReport(entries, targets);
    expect(report.errors).toBe(1);
    expect(report.errorRate).toBe(0.25);
    expect(report.availability).toBe(0.75);
    expect(report.availabilityMet).toBe(false);
    expect(report.met).toBe(false);
  });

  test('exactly 99.9% availability meets a 99.9% target', () => {
    const entries = Array.from({ length: 1000 }, (_, i) =>
      entry(i === 0 ? 503 : 200, 50),
    );
    const report = sloReport(entries, targets);
    expect(report.availability).toBe(0.999);
    expect(report.availabilityMet).toBe(true);
    expect(report.met).toBe(true);
  });

  test('a p95 equal to the target misses it (the target is strictly below)', () => {
    const entries = Array.from({ length: 20 }, (_, i) =>
      entry(200, i < 18 ? 100 : 300),
    );
    const report = sloReport(entries, targets);
    expect(report.p95Ms).toBe(300);
    expect(report.latencyMet).toBe(false);
    expect(report.availabilityMet).toBe(true);
    expect(report.met).toBe(false);
  });

  test('one slow outlier above p95 does not break the latency SLO', () => {
    const entries = Array.from({ length: 20 }, (_, i) =>
      entry(200, i === 0 ? 9000 : 100),
    );
    expect(sloReport(entries, targets).p95Ms).toBe(100);
  });

  test('no traffic burns no budget', () => {
    expect(sloReport([], targets)).toEqual({
      total: 0,
      errors: 0,
      errorRate: 0,
      availability: 1,
      p95Ms: null,
      latencyMet: true,
      availabilityMet: true,
      met: true,
    });
  });
});
