import { describe, expect, test } from 'vitest';
import { ApiError, StatusClient } from './src/status-client.js';

type Call = { url: string; method: string; headers: Headers; body?: string };

/** A fake fetch: answers from a list of canned replies and records every call. No network. */
function fakeFetch(...replies: Array<Response | Error>) {
  const calls: Call[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? 'GET',
      headers: new Headers(init?.headers),
      body: typeof init?.body === 'string' ? init.body : undefined,
    });
    const reply = replies.shift();
    if (reply === undefined) throw new Error('fake fetch: no reply left');
    if (reply instanceof Error) throw reply;
    return reply;
  };
  return { fetcher, calls };
}

const baseUrl = 'http://status.test';
const checkout = { name: 'checkout-api', tier: 'critical' };
const okHealth = {
  status: 'ok',
  version: '1.4.2',
  checks: { db: 'ok', cache: 'ok' },
};
const incident = (id: string, status = 'open') => ({
  id,
  service: 'payments-api',
  severity: 'sev1',
  summary: 'Health check returns 503',
  status,
  openedAt: '2026-12-16T08:55:00.000Z',
});

describe('listServices', () => {
  test('GETs /services with an Accept header and decodes the list', async () => {
    const { fetcher, calls } = fakeFetch(
      Response.json({ services: [checkout] }),
    );
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    expect(await client.listServices()).toEqual({
      ok: true,
      value: [checkout],
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe('http://status.test/services');
    expect(calls[0]?.method).toBe('GET');
    expect(calls[0]?.headers.get('accept')).toBe('application/json');
  });

  test('maps a 500 to an http failure without reading the body', async () => {
    const { fetcher } = fakeFetch(new Response('oops', { status: 500 }));
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    expect(await client.listServices()).toEqual({
      ok: false,
      error: 'http',
      status: 500,
    });
  });

  test('maps a rejected fetch to a network failure', async () => {
    const { fetcher } = fakeFetch(new TypeError('fetch failed'));
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    expect(await client.listServices()).toEqual({
      ok: false,
      error: 'network',
      message: 'TypeError: fetch failed',
    });
  });

  test('separates broken JSON from JSON of the wrong shape', async () => {
    const { fetcher } = fakeFetch(
      new Response('{"services":['),
      Response.json({ services: [{ name: 5 }] }),
      Response.json([checkout]),
    );
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    expect(await client.listServices()).toEqual({
      ok: false,
      error: 'invalid-json',
    });
    expect(await client.listServices()).toEqual({
      ok: false,
      error: 'invalid-body',
    });
    expect(await client.listServices()).toEqual({
      ok: false,
      error: 'invalid-body',
    });
  });

  test('works with a trailing slash on the base URL', async () => {
    const { fetcher, calls } = fakeFetch(Response.json({ services: [] }));
    const client = new StatusClient({
      baseUrl: 'http://status.test/',
      fetch: fetcher,
    });
    expect(await client.listServices()).toEqual({ ok: true, value: [] });
    expect(calls[0]?.url).toBe('http://status.test/services');
  });
});

describe('health', () => {
  test('GETs the encoded health path and decodes the body', async () => {
    const { fetcher, calls } = fakeFetch(
      Response.json(okHealth),
      Response.json(okHealth),
    );
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    expect(await client.health('checkout-api')).toEqual({
      ok: true,
      value: okHealth,
    });
    await client.health('eu/checkout api');
    expect(calls.map((call) => call.url)).toEqual([
      'http://status.test/services/checkout-api/health',
      'http://status.test/services/eu%2Fcheckout%20api/health',
    ]);
  });

  test('a 503 with a health body is a successful read of a down service', async () => {
    const down = { status: 'down', version: '3.2.0', checks: { db: 'down' } };
    const { fetcher } = fakeFetch(Response.json(down, { status: 503 }));
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    expect(await client.health('payments-api')).toEqual({
      ok: true,
      value: down,
    });
  });

  test('a 503 without a health body is still caught by the decoder', async () => {
    const { fetcher } = fakeFetch(
      new Response('<html>Service Unavailable</html>', { status: 503 }),
    );
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    expect(await client.health('payments-api')).toEqual({
      ok: false,
      error: 'invalid-json',
    });
  });

  test('a 404 is an http failure; an unknown status value is invalid-body', async () => {
    const { fetcher } = fakeFetch(
      Response.json({ error: 'unknown service' }, { status: 404 }),
      Response.json({ ...okHealth, status: 'fine' }),
    );
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    expect(await client.health('billing-api')).toEqual({
      ok: false,
      error: 'http',
      status: 404,
    });
    expect(await client.health('checkout-api')).toEqual({
      ok: false,
      error: 'invalid-body',
    });
  });
});

describe('allIncidents', () => {
  test('follows `next` through every page and yields incidents in order', async () => {
    const { fetcher, calls } = fakeFetch(
      Response.json({ items: [incident('INC-1'), incident('INC-2')], next: 2 }),
      Response.json({ items: [incident('INC-3'), incident('INC-4')], next: 3 }),
      Response.json({ items: [incident('INC-5', 'resolved')], next: null }),
    );
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    const ids: string[] = [];
    for await (const item of client.allIncidents()) ids.push(item.id);
    expect(ids).toEqual(['INC-1', 'INC-2', 'INC-3', 'INC-4', 'INC-5']);
    expect(calls.map((call) => call.url)).toEqual([
      'http://status.test/incidents?page=1',
      'http://status.test/incidents?page=2',
      'http://status.test/incidents?page=3',
    ]);
  });

  test('is lazy: breaking out early stops fetching pages', async () => {
    const { fetcher, calls } = fakeFetch(
      Response.json({ items: [incident('INC-1'), incident('INC-2')], next: 2 }),
      Response.json({ items: [incident('INC-3')], next: null }),
    );
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    for await (const item of client.allIncidents()) {
      expect(item.id).toBe('INC-1');
      break;
    }
    expect(calls).toHaveLength(1);
  });

  test('a failing page throws ApiError carrying the failure', async () => {
    const { fetcher } = fakeFetch(
      Response.json({ items: [incident('INC-1')], next: 2 }),
      new Response('', { status: 502 }),
    );
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    const seen: string[] = [];
    const run = async () => {
      for await (const item of client.allIncidents()) seen.push(item.id);
    };
    const error = await run().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).failure).toEqual({
      ok: false,
      error: 'http',
      status: 502,
    });
    expect(seen).toEqual(['INC-1']);
  });

  test('a page with the wrong shape throws ApiError invalid-body', async () => {
    const { fetcher } = fakeFetch(Response.json({ items: 'none', next: null }));
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    const iterator = client.allIncidents();
    await expect(iterator.next()).rejects.toMatchObject({
      name: 'ApiError',
      failure: { ok: false, error: 'invalid-body' },
    });
  });
});

describe('openIncident', () => {
  const draft = {
    service: 'inventory-api',
    severity: 'sev3',
    summary: 'Cache degraded',
  } as const;

  test('POSTs the draft as JSON with a bearer token and decodes the 201', async () => {
    const created = incident('INC-1006');
    const { fetcher, calls } = fakeFetch(
      Response.json(created, { status: 201 }),
    );
    const client = new StatusClient({
      baseUrl,
      token: 't0k3n',
      fetch: fetcher,
    });
    expect(await client.openIncident(draft)).toEqual({
      ok: true,
      value: created,
    });
    const call = calls[0];
    expect(call?.url).toBe('http://status.test/incidents');
    expect(call?.method).toBe('POST');
    expect(call?.headers.get('authorization')).toBe('Bearer t0k3n');
    expect(call?.headers.get('content-type')).toBe('application/json');
    expect(JSON.parse(call?.body ?? 'null')).toEqual(draft);
  });

  test('without a token it fails fast and never calls fetch', async () => {
    const { fetcher, calls } = fakeFetch();
    const client = new StatusClient({ baseUrl, fetch: fetcher });
    expect(await client.openIncident(draft)).toEqual({
      ok: false,
      error: 'no-token',
    });
    expect(calls).toHaveLength(0);
  });

  test('a 401 is an http failure and the token is not in the result', async () => {
    const { fetcher } = fakeFetch(
      Response.json({ error: 'wrong token' }, { status: 401 }),
    );
    const client = new StatusClient({
      baseUrl,
      token: 's3cret',
      fetch: fetcher,
    });
    const result = await client.openIncident(draft);
    expect(result).toEqual({ ok: false, error: 'http', status: 401 });
    expect(JSON.stringify(result)).not.toContain('s3cret');
  });
});
