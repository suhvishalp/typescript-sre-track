import { describe, expect, test } from 'vitest';
import { parseLogLine, summarize, type LogEntry } from './src/log-line.js';

const line =
  '2026-12-16T09:00:01.120Z checkout-api GET /cart 200 123ms req-7f3a';

describe('parseLogLine', () => {
  test('parses a valid line with numbers for status and duration', () => {
    expect(parseLogLine(line)).toEqual({
      timestamp: '2026-12-16T09:00:01.120Z',
      service: 'checkout-api',
      method: 'GET',
      path: '/cart',
      status: 200,
      durationMs: 123,
      requestId: 'req-7f3a',
    });
  });

  test('0ms is a valid duration', () => {
    const entry = parseLogLine(
      '2026-12-16T09:00:03.007Z checkout-api GET /healthz 200 0ms req-7f3e',
    );
    expect(entry?.durationMs).toBe(0);
  });

  test('tolerates surrounding whitespace and a Windows line ending', () => {
    expect(parseLogLine(`  ${line}\r`)?.requestId).toBe('req-7f3a');
  });

  test.each([
    ['an empty line', ''],
    ['a free-text line', 'WARN connection pool exhausted, retrying'],
    [
      'a missing field',
      '2026-12-16T09:00:01.120Z checkout-api GET /cart 200 123ms',
    ],
    ['an extra field', `${line} extra`],
    [
      'a non-ISO timestamp',
      '16/12/2026 checkout-api GET /cart 200 123ms req-7f3a',
    ],
    [
      'an impossible date',
      '2026-13-45T09:00:01.120Z checkout-api GET /cart 200 123ms req-7f3a',
    ],
    [
      'a lowercase method',
      '2026-12-16T09:00:01.120Z checkout-api get /cart 200 123ms req-7f3a',
    ],
    [
      'a path without a slash',
      '2026-12-16T09:00:01.120Z checkout-api GET cart 200 123ms req-7f3a',
    ],
    [
      'a word status',
      '2026-12-16T09:00:01.120Z checkout-api GET /cart OK 123ms req-7f3a',
    ],
    [
      'a four-digit status',
      '2026-12-16T09:00:01.120Z checkout-api GET /cart 2000 123ms req-7f3a',
    ],
    [
      'an out-of-range status',
      '2026-12-16T09:00:01.120Z checkout-api GET /cart 700 123ms req-7f3a',
    ],
    [
      'a duration without ms',
      '2026-12-16T09:00:01.120Z checkout-api GET /cart 200 123 req-7f3a',
    ],
    [
      'a non-numeric duration',
      '2026-12-16T09:00:01.120Z checkout-api GET /cart 200 abcms req-7f3a',
    ],
    [
      'a bare ms',
      '2026-12-16T09:00:01.120Z checkout-api GET /cart 200 ms req-7f3a',
    ],
    [
      'a fractional duration',
      '2026-12-16T09:00:01.120Z checkout-api GET /cart 200 12.5ms req-7f3a',
    ],
    [
      'a negative duration',
      '2026-12-16T09:00:01.120Z checkout-api GET /cart 200 -5ms req-7f3a',
    ],
  ])('rejects %s', (_label, input) => {
    expect(parseLogLine(input)).toBeNull();
  });
});

describe('summarize', () => {
  const entry = (service: string, status: number): LogEntry => ({
    timestamp: '2026-12-16T09:00:01.120Z',
    service,
    method: 'GET',
    path: '/',
    status,
    durationMs: 1,
    requestId: 'req-1',
  });

  test('counts per status class and per service', () => {
    const summary = summarize([
      entry('checkout-api', 200),
      entry('checkout-api', 201),
      entry('checkout-api', 502),
      entry('inventory-api', 304),
      entry('payments-api', 404),
      entry('payments-api', 503),
    ]);
    expect(summary).toEqual({
      total: 6,
      byStatusClass: { '2xx': 2, '3xx': 1, '4xx': 1, '5xx': 2 },
      byService: { 'checkout-api': 3, 'inventory-api': 1, 'payments-api': 2 },
    });
  });

  test('always reports all four status classes, even with no entries', () => {
    expect(summarize([])).toEqual({
      total: 0,
      byStatusClass: { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 },
      byService: {},
    });
  });
});
