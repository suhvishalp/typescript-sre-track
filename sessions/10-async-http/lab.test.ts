import { describe, expect, test } from 'vitest';
import { typeErrors } from '../../tools/type-check.js';
import { StatusClient } from './src/status-client.js';

interface Call {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
  signal: AbortSignal | undefined;
}

type Reply = Response | Error | 'wait-for-abort';

/**
 * A fake fetch with the real fetch's type. It answers from a list of canned replies and
 * records every call. No sockets, no network. 'wait-for-abort' never answers: it rejects
 * with signal.reason when the signal aborts, exactly like the real fetch (and fails at once
 * if no signal was passed, because nothing could ever end the wait).
 */
function fakeFetch(...replies: Reply[]) {
  const calls: Call[] = [];
  const fetcher: typeof fetch = (input, init) => {
    const signal = init?.signal ?? undefined;
    calls.push({
      url: String(input),
      method: init?.method ?? 'GET',
      headers: new Headers(init?.headers),
      body: typeof init?.body === 'string' ? init.body : undefined,
      signal,
    });
    if (signal?.aborted) return Promise.reject(signal.reason);
    const reply = replies.shift();
    if (reply === undefined) {
      return Promise.reject(new Error('fake fetch: no reply left'));
    }
    if (reply instanceof Error) return Promise.reject(reply);
    if (reply === 'wait-for-abort') {
      if (signal === undefined) {
        return Promise.reject(
          new Error(
            'fake fetch: no signal was passed, so this call could never be cancelled',
          ),
        );
      }
      return new Promise<Response>((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
      });
    }
    return Promise.resolve(reply);
  };
  return { fetcher, calls };
}

const baseUrl = 'http://status.test';
const checkoutStatus = {
  service: 'checkout-api',
  state: 'ok',
  version: '1.4.2',
  checkedAt: '2026-12-17T10:45:00.000Z',
};
const incident = {
  id: 'INC-1005',
  service: 'payments-api',
  title: 'Health check returns 503',
  severity: 'critical',
  status: 'open',
  openedAt: '2026-12-17T08:55:00.000Z',
  updatedAt: '2026-12-17T08:55:00.000Z',
  tags: ['health'],
};

describe('requests: typed models in, the right HTTP out', () => {
  test('getServiceStatus GETs /services/:name/status and returns the typed body', async () => {
    const { fetcher, calls } = fakeFetch(Response.json(checkoutStatus));
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    expect(await client.getServiceStatus('checkout-api')).toEqual({
      ok: true,
      value: checkoutStatus,
    });
    expect(calls[0]?.url).toBe(
      'http://status.test/services/checkout-api/status',
    );
    expect(calls[0]?.method).toBe('GET');
    expect(calls[0]?.headers.get('accept')).toBe('application/json');
  });

  test('listIncidents turns the query into search params, skipping unset fields', async () => {
    const list = { items: [incident], total: 1 };
    const { fetcher, calls } = fakeFetch(
      Response.json(list),
      Response.json(list),
    );
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    const result = await client.listIncidents({
      service: 'payments-api',
      status: 'open',
      severity: undefined,
      limit: 2,
    });
    expect(result).toEqual({ ok: true, value: list });
    expect(calls[0]?.url).toBe(
      'http://status.test/incidents?service=payments-api&status=open&limit=2',
    );
    await client.listIncidents({ severity: 'critical' });
    expect(calls[1]?.url).toBe(
      'http://status.test/incidents?severity=critical',
    );
  });

  test('listIncidents with no query calls /incidents without a "?"', async () => {
    const { fetcher, calls } = fakeFetch(
      Response.json({ items: [], total: 0 }),
    );
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    await client.listIncidents();
    expect(calls[0]?.url).toBe('http://status.test/incidents');
  });

  test('createIncident POSTs the body as JSON and returns the created incident', async () => {
    const { fetcher, calls } = fakeFetch(
      Response.json(incident, { status: 201 }),
    );
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    const draft = {
      service: 'payments-api',
      title: 'Health check returns 503',
      severity: 'critical',
      tags: ['health'],
    } as const;
    expect(await client.createIncident(draft)).toEqual({
      ok: true,
      value: incident,
    });
    expect(calls[0]?.url).toBe('http://status.test/incidents');
    expect(calls[0]?.method).toBe('POST');
    expect(calls[0]?.headers.get('content-type')).toBe('application/json');
    expect(JSON.parse(calls[0]?.body ?? 'null')).toEqual(draft);
  });
});

describe('failures are data: every method resolves to a Result, never rejects', () => {
  test('no response at all → { kind: "network" } with the error message', async () => {
    const { fetcher } = fakeFetch(new TypeError('fetch failed'));
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    await expect(client.getServiceStatus('payments-api')).resolves.toEqual({
      ok: false,
      error: { kind: 'network', message: 'fetch failed' },
    });
  });

  test('a non-2xx response → { kind: "http", status }, even when it has a JSON body', async () => {
    const { fetcher } = fakeFetch(
      Response.json({ ...checkoutStatus, state: 'down' }, { status: 503 }),
    );
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    expect(await client.getServiceStatus('payments-api')).toEqual({
      ok: false,
      error: { kind: 'http', status: 503 },
    });
  });

  test('a 2xx body that is not JSON → { kind: "parse" }', async () => {
    const { fetcher } = fakeFetch(new Response('<html>maintenance</html>'));
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    const result = await client.listIncidents();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('parse');
      expect(result.error).toHaveProperty('message', expect.any(String));
    }
  });

  test('JSON with the wrong shape → { kind: "parse" }, not a lie about the type', async () => {
    const { fetcher } = fakeFetch(Response.json({ incidents: [] }));
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    const result = await client.listIncidents();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('parse');
  });
});

describe('cancellation: a deadline on every call, and the caller can cancel', () => {
  test('fetch always receives an AbortSignal, even when the caller passes none', async () => {
    const { fetcher, calls } = fakeFetch(Response.json(checkoutStatus));
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    await client.getServiceStatus('checkout-api');
    expect(calls[0]?.signal).toBeInstanceOf(AbortSignal);
  });

  test('no answer before timeoutMs → { kind: "timeout", ms }', async () => {
    const { fetcher } = fakeFetch('wait-for-abort');
    const client = new StatusClient({ baseUrl, fetch: fetcher, timeoutMs: 20 });
    expect(await client.getServiceStatus('inventory-api')).toEqual({
      ok: false,
      error: { kind: 'timeout', ms: 20 },
    });
  });

  test('a caller signal that is already aborted → { kind: "aborted" }', async () => {
    const { fetcher } = fakeFetch(Response.json(checkoutStatus));
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    const result = await client.getServiceStatus('checkout-api', {
      signal: AbortSignal.abort(),
    });
    expect(result).toEqual({ ok: false, error: { kind: 'aborted' } });
  });

  test('the caller cancels while waiting → { kind: "aborted" }, not a timeout', async () => {
    const { fetcher } = fakeFetch('wait-for-abort');
    const client = new StatusClient({
      baseUrl,
      fetch: fetcher,
      timeoutMs: 5000,
    });
    const controller = new AbortController();
    const pending = client.listIncidents(
      { status: 'open' },
      { signal: controller.signal },
    );
    controller.abort();
    expect(await pending).toEqual({ ok: false, error: { kind: 'aborted' } });
  });
});

describe('the compiler enforces the contracts', () => {
  test('a Result must be checked before .value, and the request models reject wrong input', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `
import { StatusClient } from './src/status-client.js';
const client = new StatusClient({ baseUrl: 'http://x.test' });
const status = await client.getServiceStatus('checkout-api');
console.log(status.value.state);
void client.getServiceStatus('search-api');
void client.listIncidents({ team: 'sre' });
void client.listIncidents({ status: 'closed' });
void client.listIncidents({ limit: '10' });
void client.createIncident({ service: 'checkout-api', title: 'x', severity: 'sev1' });
void client.createIncident({ service: 'checkout-api', severity: 'minor' });
void client.createIncident({ id: 'INC-1', service: 'checkout-api', title: 'x', severity: 'minor' });
if (status.ok) console.log(status.value.state);
else if (status.error.kind === 'http') console.log(status.error.status);
`,
    );
    const at = (line: number) =>
      errors.filter((e) => e.line === line).map((e) => e.code);
    expect(at(5), '.value before checking ok').toContain(2339);
    expect(at(6), 'unknown service name').toContain(2345);
    expect(at(7), 'unknown query parameter').toContain(2353);
    expect(at(8), 'status value not allowed').toContain(2322);
    expect(at(9), 'limit must be a number').toContain(2322);
    expect(at(10), 'severity value not allowed').toContain(2322);
    expect(at(11), 'title is required').toContain(2345);
    expect(at(12), 'the server assigns the id').toContain(2353);
    expect(at(13), 'after narrowing, value is fine').toEqual([]);
    expect(at(14), 'after narrowing on kind, status is fine').toEqual([]);
  });
});
