/**
 * Session 10 · A local mock of the fleet status API (given: you don't change this file).
 *
 * Start it:  npm run mock                       (port 4020)
 *            MOCK_PORT=4027 npm run mock        (another port; PowerShell: $env:MOCK_PORT='4027'; npm run mock)
 * Stop it:   Ctrl+C
 *
 * Routes
 *   GET  /services/:name/status   200 checkout-api (ok), 200 inventory-api (degraded, answers after 800 ms),
 *                                 503 payments-api (down), 404 any other name
 *   GET  /incidents               200 {"items":[…],"total":N}
 *                                 filters: ?service= &status= &severity= &limit= (1–50)
 *                                 400 for an unknown parameter or a bad value
 *   POST /incidents               201 the new incident · 400 when the body is wrong
 *
 * The lab never needs this server: its tests use a fake fetch. The server is for the demo.
 * `route()` is a pure function and `mockFetch` answers from it without a socket, so code-alongs
 * and the demo's --offline mode see exactly the same data.
 */
import { createServer, type IncomingMessage } from 'node:http';
import { pathToFileURL } from 'node:url';

export interface MockRequest {
  method: string;
  url: string; // path and query, e.g. /incidents?status=open
  body?: string;
}
export interface MockResponse {
  status: number;
  body: string;
  /** Wait this long before answering, to make timeouts visible. */
  delayMs?: number;
}

const statuses: Record<string, MockResponse> = {
  'checkout-api': {
    status: 200,
    body: '{"service":"checkout-api","state":"ok","version":"1.4.2","checkedAt":"2026-12-17T10:45:00.000Z"}',
  },
  'inventory-api': {
    status: 200,
    body: '{"service":"inventory-api","state":"degraded","version":"2.0.1","checkedAt":"2026-12-17T10:45:00.000Z"}',
    delayMs: 800,
  },
  'payments-api': {
    status: 503,
    body: '{"service":"payments-api","state":"down","version":"3.2.0","checkedAt":"2026-12-17T10:45:00.000Z"}',
  },
};

interface StoredIncident {
  id: string;
  service: string;
  title: string;
  severity: string;
  status: string;
  openedAt: string;
  updatedAt: string;
  assignee?: string;
  tags: string[];
}

const seed: readonly StoredIncident[] = [
  {
    id: 'INC-1001',
    service: 'payments-api',
    title: 'Card authorisations failing',
    severity: 'critical',
    status: 'resolved',
    openedAt: '2026-12-14T02:11:00.000Z',
    updatedAt: '2026-12-14T03:40:00.000Z',
    assignee: 'amira',
    tags: ['payments', 'card'],
  },
  {
    id: 'INC-1002',
    service: 'checkout-api',
    title: 'p95 latency above 300 ms',
    severity: 'minor',
    status: 'resolved',
    openedAt: '2026-12-14T09:40:00.000Z',
    updatedAt: '2026-12-14T11:05:00.000Z',
    tags: ['latency'],
  },
  {
    id: 'INC-1003',
    service: 'inventory-api',
    title: 'Cache cluster unreachable',
    severity: 'major',
    status: 'acknowledged',
    openedAt: '2026-12-15T22:05:00.000Z',
    updatedAt: '2026-12-15T22:20:00.000Z',
    assignee: 'jonas',
    tags: ['cache'],
  },
  {
    id: 'INC-1004',
    service: 'checkout-api',
    title: 'Error rate 2% on POST /cart',
    severity: 'major',
    status: 'mitigated',
    openedAt: '2026-12-16T03:02:00.000Z',
    updatedAt: '2026-12-16T04:15:00.000Z',
    tags: ['errors', 'cart'],
  },
  {
    id: 'INC-1005',
    service: 'payments-api',
    title: 'Health check returns 503',
    severity: 'critical',
    status: 'open',
    openedAt: '2026-12-17T08:55:00.000Z',
    updatedAt: '2026-12-17T08:55:00.000Z',
    tags: ['health'],
  },
];

const services = ['checkout-api', 'inventory-api', 'payments-api'];
const severityValues = ['critical', 'major', 'minor'];
const statusValues = ['open', 'acknowledged', 'mitigated', 'resolved'];
const filters: Record<string, readonly string[]> = {
  service: services,
  status: statusValues,
  severity: severityValues,
};
/** The mock's clock is fixed, so new incidents always get the same timestamps. */
const NOW = '2026-12-17T11:00:00.000Z';

let incidents: StoredIncident[] = [...seed];
let nextId = 1006;

/** Forget incidents created with POST (used between demo runs and by tests). */
export function resetMock(): void {
  incidents = [...seed];
  nextId = 1006;
}

function json(status: number, value: unknown): MockResponse {
  return { status, body: JSON.stringify(value) };
}

function listIncidents(params: URLSearchParams): MockResponse {
  let matches = incidents;
  for (const [key, value] of params) {
    if (key === 'limit') continue;
    const allowed = filters[key];
    if (allowed === undefined) {
      return json(400, { error: `unknown query parameter: ${key}` });
    }
    if (!allowed.includes(value)) {
      return json(400, {
        error: `${key} must be one of ${allowed.join(', ')}`,
      });
    }
    matches = matches.filter((incident) => incident[key as 'status'] === value);
  }
  const limit = Number(params.get('limit') ?? '50');
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
    return json(400, { error: 'limit must be a whole number from 1 to 50' });
  }
  return json(200, { items: matches.slice(0, limit), total: matches.length });
}

function createIncident(text: string): MockResponse {
  let draft: unknown;
  try {
    draft = JSON.parse(text);
  } catch {
    return json(400, { error: 'body is not JSON' });
  }
  if (
    typeof draft !== 'object' ||
    draft === null ||
    !('service' in draft) ||
    !services.includes(String(draft.service)) ||
    !('severity' in draft) ||
    !severityValues.includes(String(draft.severity)) ||
    !('title' in draft) ||
    typeof draft.title !== 'string' ||
    draft.title.trim() === ''
  ) {
    return json(400, {
      error: 'need service, title and severity (critical, major or minor)',
    });
  }
  const tags =
    'tags' in draft && Array.isArray(draft.tags) ? draft.tags.map(String) : [];
  const incident: StoredIncident = {
    id: `INC-${nextId++}`,
    service: String(draft.service),
    title: draft.title,
    severity: String(draft.severity),
    status: 'open',
    openedAt: NOW,
    updatedAt: NOW,
    tags,
  };
  incidents.push(incident);
  return json(201, incident);
}

/** The whole API as a pure function: request in, response out. */
export function route(request: MockRequest): MockResponse {
  const url = new URL(request.url, 'http://mock.local');
  const parts = url.pathname.split('/').filter(Boolean);

  if (
    request.method === 'GET' &&
    parts.length === 3 &&
    parts[0] === 'services' &&
    parts[2] === 'status'
  ) {
    return (
      statuses[decodeURIComponent(parts[1] ?? '')] ??
      json(404, { error: 'unknown service' })
    );
  }
  if (url.pathname === '/incidents' && request.method === 'GET') {
    return listIncidents(url.searchParams);
  }
  if (url.pathname === '/incidents' && request.method === 'POST') {
    return createIncident(request.body ?? '');
  }
  return json(404, { error: 'no such route' });
}

/**
 * A fetch that answers from route() without opening a socket. It has the same type as the
 * real fetch, waits for `delayMs`, and rejects with `signal.reason` when the signal aborts,
 * exactly like the real fetch does.
 */
export const mockFetch: typeof fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const answer = route({
    method: init?.method ?? 'GET',
    url: url.pathname + url.search,
    body: typeof init?.body === 'string' ? init.body : undefined,
  });
  const signal = init?.signal ?? undefined;
  return new Promise<Response>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve(
        new Response(answer.body, {
          status: answer.status,
          headers: { 'content-type': 'application/json' },
        }),
      );
    }, answer.delayMs ?? 0);
    function onAbort() {
      clearTimeout(timer);
      reject(signal?.reason);
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
};

async function readBody(request: IncomingMessage): Promise<string> {
  let body = '';
  for await (const chunk of request) body += String(chunk);
  return body;
}

export function startMockServer(port: number) {
  const server = createServer(async (request, response) => {
    const answer = route({
      method: request.method ?? 'GET',
      url: request.url ?? '/',
      body: await readBody(request),
    });
    setTimeout(() => {
      if (response.destroyed) return; // the client gave up (timeout or cancel)
      response.writeHead(answer.status, {
        'content-type': 'application/json',
      });
      response.end(answer.body);
    }, answer.delayMs ?? 0);
    console.log(`${request.method} ${request.url} -> ${answer.status}`);
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`Mock fleet status API on http://127.0.0.1:${port}`);
  });
  return server;
}

const isMain = import.meta.url === pathToFileURL(process.argv[1] ?? '').href;
if (isMain) {
  const server = startMockServer(Number(process.env.MOCK_PORT ?? 4020));
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
