/**
 * Module 05 · Local mock of the fleet status API.
 *
 * Start it:  npm run mock                      (port 4020)
 *            MOCK_PORT=4027 npm run mock       (another port)
 *            MOCK_TOKEN=s3cret npm run mock    (another bearer token; default dev-token)
 * Stop it:   Ctrl+C
 *
 * Routes
 *   GET  /services                    200 {"services":[...]}
 *   GET  /services/:name/health       200 ok/degraded, 503 down, 404 unknown,
 *                                     legacy-api sends malformed JSON on purpose
 *   GET  /incidents?page=N            200 {"items":[...],"next":N|null}, 400 bad page
 *   POST /incidents                   needs Authorization: Bearer <token>; 201 / 400 / 401
 *
 * `route()` is a pure function so demos and tests can use the same data without a socket.
 */
import { createServer, type IncomingMessage } from 'node:http';
import { pathToFileURL } from 'node:url';

export type MockRequest = {
  method: string;
  url: string; // path and query, e.g. /incidents?page=2
  authorization?: string;
  body?: string;
};
export type MockResponse = { status: number; body: string };

const services = [
  { name: 'checkout-api', tier: 'critical' },
  { name: 'inventory-api', tier: 'standard' },
  { name: 'payments-api', tier: 'critical' },
];

const health: Record<string, { status: number; body: string }> = {
  'checkout-api': {
    status: 200,
    body: '{"status":"ok","version":"1.4.2","checks":{"db":"ok","cache":"ok"}}',
  },
  'inventory-api': {
    status: 200,
    body: '{"status":"degraded","version":"2.0.1","checks":{"db":"ok","cache":"down"}}',
  },
  'payments-api': {
    status: 503,
    body: '{"status":"down","version":"3.2.0","checks":{"db":"down","cache":"ok"}}',
  },
  'legacy-api': { status: 200, body: '{"status":"ok","version":' },
};

const incidents = [
  {
    id: 'INC-1001',
    service: 'payments-api',
    severity: 'sev1',
    summary: 'Card authorisations failing',
    status: 'resolved',
    openedAt: '2026-12-14T02:11:00.000Z',
  },
  {
    id: 'INC-1002',
    service: 'checkout-api',
    severity: 'sev3',
    summary: 'p95 latency above 300 ms',
    status: 'resolved',
    openedAt: '2026-12-14T09:40:00.000Z',
  },
  {
    id: 'INC-1003',
    service: 'inventory-api',
    severity: 'sev2',
    summary: 'Cache cluster unreachable',
    status: 'open',
    openedAt: '2026-12-15T22:05:00.000Z',
  },
  {
    id: 'INC-1004',
    service: 'checkout-api',
    severity: 'sev2',
    summary: 'Error rate 2% on POST /cart',
    status: 'resolved',
    openedAt: '2026-12-16T03:02:00.000Z',
  },
  {
    id: 'INC-1005',
    service: 'payments-api',
    severity: 'sev1',
    summary: 'Health check returns 503',
    status: 'open',
    openedAt: '2026-12-16T08:55:00.000Z',
  },
];

const PAGE_SIZE = 2;
let nextId = 1006;

function json(status: number, value: unknown): MockResponse {
  return { status, body: JSON.stringify(value) };
}

function isDraft(
  value: unknown,
): value is { service: string; severity: string; summary: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'service' in value &&
    typeof value.service === 'string' &&
    'severity' in value &&
    ['sev1', 'sev2', 'sev3'].includes(String(value.severity)) &&
    'summary' in value &&
    typeof value.summary === 'string' &&
    value.summary.length > 0
  );
}

export function route(
  request: MockRequest,
  token = process.env.MOCK_TOKEN ?? 'dev-token',
): MockResponse {
  const url = new URL(request.url, 'http://mock.local');
  const parts = url.pathname.split('/').filter(Boolean);

  if (request.method === 'GET' && url.pathname === '/services') {
    return json(200, { services });
  }
  if (
    request.method === 'GET' &&
    parts.length === 3 &&
    parts[0] === 'services' &&
    parts[2] === 'health'
  ) {
    const found = health[decodeURIComponent(parts[1] ?? '')];
    return found ?? json(404, { error: 'unknown service' });
  }
  if (url.pathname === '/incidents' && request.method === 'GET') {
    const page = Number(url.searchParams.get('page') ?? '1');
    const pages = Math.ceil(incidents.length / PAGE_SIZE);
    if (!Number.isSafeInteger(page) || page < 1 || page > pages) {
      return json(400, { error: 'page must be 1..' + pages });
    }
    const items = incidents.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    return json(200, { items, next: page < pages ? page + 1 : null });
  }
  if (url.pathname === '/incidents' && request.method === 'POST') {
    if (request.authorization !== `Bearer ${token}`) {
      return json(401, { error: 'missing or wrong bearer token' });
    }
    let draft: unknown;
    try {
      draft = JSON.parse(request.body ?? '');
    } catch {
      return json(400, { error: 'body is not JSON' });
    }
    if (!isDraft(draft)) {
      return json(400, { error: 'need service, severity (sev1-3), summary' });
    }
    const incident = {
      id: `INC-${nextId++}`,
      service: draft.service,
      severity: draft.severity,
      summary: draft.summary,
      status: 'open',
      openedAt: new Date().toISOString(),
    };
    return json(201, incident);
  }
  return json(404, { error: 'no such route' });
}

async function readBody(request: IncomingMessage): Promise<string> {
  let body = '';
  for await (const chunk of request) body += String(chunk);
  return body;
}

export function startMockServer(port: number) {
  const server = createServer(async (request, response) => {
    const result = route({
      method: request.method ?? 'GET',
      url: request.url ?? '/',
      authorization: request.headers.authorization,
      body: await readBody(request),
    });
    response.writeHead(result.status, { 'content-type': 'application/json' });
    response.end(result.body);
    console.log(`${request.method} ${request.url} -> ${result.status}`);
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`Mock status API on http://127.0.0.1:${port}`);
  });
  return server;
}

const isMain = import.meta.url === pathToFileURL(process.argv[1] ?? '').href;
if (isMain) {
  const server = startMockServer(Number(process.env.MOCK_PORT ?? 4020));
  process.on('SIGINT', () => server.close(() => process.exit(0)));
  process.on('SIGTERM', () => server.close(() => process.exit(0)));
}
