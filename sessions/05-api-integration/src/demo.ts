/**
 * Module 05 · Demo: an on-call status sweep with StatusClient.
 *
 *   npm run lab -- 05 demo                              offline: fake fetch over the mock routes
 *   STATUS_TOKEN=dev-token npm run lab -- 05 demo       ... and open an incident
 *   npm run lab -- 05 demo http://127.0.0.1:4020        real HTTP against `npm run mock`
 */
import { route } from './server.js';
import { StatusClient, type ApiFailure } from './status-client.js';

// Answers like the mock server, without a socket. Same `typeof fetch` contract as the real one.
const offlineFetch: typeof fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const headers = new Headers(init?.headers);
  const answer = route({
    method: init?.method ?? 'GET',
    url: url.pathname + url.search,
    authorization: headers.get('authorization') ?? undefined,
    body: typeof init?.body === 'string' ? init.body : undefined,
  });
  return new Response(answer.body, {
    status: answer.status,
    headers: { 'content-type': 'application/json' },
  });
};

function describe(failure: ApiFailure): string {
  switch (failure.error) {
    case 'http':
      return `error: http ${failure.status}`;
    case 'network':
      return `error: network (${failure.message})`;
    default:
      return `error: ${failure.error}`;
  }
}

const baseUrl = process.argv[2];
const token = process.env.STATUS_TOKEN;
const client = new StatusClient({
  baseUrl: baseUrl ?? 'http://status.offline',
  token,
  fetch: baseUrl === undefined ? offlineFetch : fetch,
});

// Never print the token itself: only whether it is set.
console.log(
  `mode: ${baseUrl ?? 'offline'} · token: ${token === undefined ? 'not set' : 'set'}`,
);

const services = await client.listServices();
if (!services.ok) {
  console.log('services:', describe(services));
  process.exitCode = 1;
} else {
  console.log(
    'services:',
    services.value.map((s) => `${s.name} (${s.tier})`).join(', '),
  );
}

for (const name of [
  'checkout-api',
  'inventory-api',
  'payments-api',
  'legacy-api',
  'billing-api',
]) {
  const result = await client.health(name);
  if (!result.ok) {
    console.log(`health ${name.padEnd(14)}${describe(result)}`);
    continue;
  }
  const failing = Object.entries(result.value.checks)
    .filter(([, status]) => status !== 'ok')
    .map(([check, status]) => `${check}=${status}`)
    .join(' ');
  console.log(
    `health ${name.padEnd(14)}${result.value.status.padEnd(10)}v${result.value.version} ${failing}`.trimEnd(),
  );
}

try {
  let total = 0;
  for await (const incident of client.allIncidents()) {
    total += 1;
    if (incident.status === 'open') {
      console.log(
        `open incident ${incident.id} ${incident.severity} ${incident.service}: ${incident.summary}`,
      );
    }
  }
  console.log(`incidents: ${total} total`);
} catch (error) {
  console.log('incidents failed:', String(error));
}

const opened = await client.openIncident({
  service: 'inventory-api',
  severity: 'sev3',
  summary: 'Cache degraded, serving from db',
});
console.log(
  'new incident:',
  opened.ok
    ? `${opened.value.id} ${opened.value.status}`
    : describe(opened) +
        (opened.error === 'no-token' ? ' (set STATUS_TOKEN)' : ''),
);
