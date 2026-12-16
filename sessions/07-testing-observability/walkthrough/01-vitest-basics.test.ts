/**
 * Module 07 · Code-along 1 — Vitest: arrange, act, assert
 *
 * Run it:    npm run lab -- 07 walk 1
 *            npm run lab -- 07 walk 1 --reporter=verbose   (one line per test)
 * Check it:  npm run typecheck
 *
 * This file is a test file: `walk 1` runs it with Vitest, not tsx.
 * TRY lines are experiments: uncomment one, observe, then comment it out again.
 */
// TODO (STEP 1.3): add `describe` and `vi` to this import when you need them.
import { expect, test } from 'vitest';

// Given: the code under test. In a real repo it lives in src/ and the test imports it.
export type StatusClass = '2xx' | '3xx' | '4xx' | '5xx' | 'other';

export function statusClass(status: number): StatusClass {
  if (status >= 200 && status < 300) return '2xx';
  if (status >= 300 && status < 400) return '3xx';
  if (status >= 400 && status < 500) return '4xx';
  if (status >= 500 && status < 600) return '5xx';
  return 'other';
}

export interface Pager {
  page(service: string, message: string): Promise<void>;
}

export async function alertIfDown(
  service: string,
  healthy: boolean,
  pager: Pager,
): Promise<boolean> {
  if (healthy) return false;
  await pager.page(service, `${service} failed its health check`);
  return true;
}

export async function fetchHealth(
  url: string,
  fetcher: typeof fetch,
): Promise<string> {
  const response = await fetcher(url);
  if (!response.ok)
    throw new Error(`health check failed: HTTP ${response.status}`);
  const body: unknown = await response.json();
  if (
    typeof body === 'object' &&
    body !== null &&
    'status' in body &&
    typeof body.status === 'string'
  ) {
    return body.status;
  }
  throw new Error('health check failed: no status field');
}

// STEP 1.0 — Given: one passing test so the file runs from the start.
test('given: 200 is a 2xx', () => {
  expect(statusClass(200)).toBe('2xx');
});

// STEP 1.1 — Arrange, act, assert. One behaviour per test, named like a sentence.
// TODO: test('a 503 is a server error', () => { ... }) with three commented blocks:
//       // Arrange  → const status = 503;
//       // Act      → const result = statusClass(status);
//       // Assert   → expect(result).toBe('5xx');

// TRY 1.1 — uncomment: what does the checker say?
// statusClass('503');

// STEP 1.2 — test.each: one table, many cases. Boundaries are where bugs live.
// TODO: test.each([...rows])('statusClass(%i) is %s', (status, expected) => { ... }).
//       Rows: [199, 'other'], [200, '2xx'], [301, '3xx'], [404, '4xx'], [429, '4xx'],
//             [599, '5xx'], [600, 'other'].

// STEP 1.3 — vi.fn: a fake pager that records every call. No real page at 3 a.m.
// TODO: describe('alertIfDown', () => { ... }) with two tests:
//   'pages once when the service is down':
//       const page = vi.fn(async () => {});
//       const sent = await alertIfDown('payments-api', false, { page });
//       expect sent toBe true, page toHaveBeenCalledTimes(1), and
//       toHaveBeenCalledWith('payments-api', 'payments-api failed its health check').
//   'stays quiet when the service is healthy':
//       same, with healthy = true → returns false and page not.toHaveBeenCalled().

// STEP 1.4 — Async failures: await expect(...).rejects / .resolves.
// TODO: describe('fetchHealth', () => { ... }) with two tests:
//   'a 503 rejects with the status in the message':
//       const fetcher = vi.fn(async () => new Response('busy', { status: 503 }));
//       await expect(fetchHealth('http://checkout-api/healthz', fetcher)).rejects.toThrow('HTTP 503');
//       expect(fetcher).toHaveBeenCalledWith('http://checkout-api/healthz');
//   'a healthy body resolves to its status':
//       const fetcher = async () =>
//         Response.json({ status: 'ok', version: '1.4.2', checks: { db: 'ok', cache: 'ok' } });
//       await expect(fetchHealth(...same url..., fetcher)).resolves.toBe('ok');

// TRY 1.4 — in the 503 test, delete the `await` before expect(...) AND change 'HTTP 503' to
//           'HTTP 500'. Run it and read the warning above the failure. Then put both back.
