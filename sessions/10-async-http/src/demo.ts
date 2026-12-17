/**
 * Session 10 · Demo: an on-call sweep with the typed StatusClient.
 *
 *   npm run mock                         terminal 1: the mock fleet status API on port 4020
 *   npm run lab -- 10 demo               terminal 2: real HTTP against the mock
 *   npm run lab -- 10 demo --offline     no server needed: the same data through mockFetch
 *
 * Uses MOCK_PORT if you started the mock on another port.
 */
import { serviceNames } from './models.js';
import { mockFetch } from './server.js';
import { StatusClient, type ApiFailure } from './status-client.js';

/** One readable line per failure. The never check makes a new kind a compile error here. */
function describeFailure(failure: ApiFailure): string {
  switch (failure.kind) {
    case 'network':
      return `network error (${failure.message})`;
    case 'timeout':
      return `timed out after ${failure.ms} ms`;
    case 'aborted':
      return 'cancelled by the caller';
    case 'http':
      return `HTTP ${failure.status}`;
    case 'parse':
      return `unexpected response (${failure.message})`;
    default: {
      const unreachable: never = failure;
      return unreachable;
    }
  }
}

async function main(): Promise<number> {
  const offline = process.argv.includes('--offline');
  const baseUrl = `http://127.0.0.1:${process.env.MOCK_PORT ?? '4020'}`;
  const client = new StatusClient({
    baseUrl,
    fetch: offline ? mockFetch : fetch,
    timeoutMs: 500,
  });
  console.log(
    `mode: ${offline ? 'offline (mockFetch)' : baseUrl} · timeout 500 ms`,
  );

  // 1. Status sweep: three calls in parallel. Results never reject, so Promise.all is safe.
  const sweep = await Promise.all(
    serviceNames.map(
      async (name) => [name, await client.getServiceStatus(name)] as const,
    ),
  );
  for (const [name, result] of sweep) {
    const text = result.ok
      ? `${result.value.state} (v${result.value.version})`
      : describeFailure(result.error);
    console.log(`status    ${name.padEnd(14)} ${text}`);
  }
  if (
    sweep.every(([, result]) => !result.ok && result.error.kind === 'network')
  ) {
    console.log(
      'No server? Start it with `npm run mock`, or run: npm run lab -- 10 demo --offline',
    );
    return 1;
  }

  // 2. Typed query parameters.
  const open = await client.listIncidents({ status: 'open' });
  if (open.ok) {
    console.log(`open      ${open.value.total} incident(s)`);
    for (const incident of open.value.items) {
      console.log(
        `          ${incident.id} ${incident.severity.padEnd(8)} ${incident.service.padEnd(14)} ${incident.title}`,
      );
    }
  } else {
    console.log('open     ', describeFailure(open.error));
  }

  const latest = await client.listIncidents({
    service: 'checkout-api',
    limit: 1,
  });
  console.log(
    'checkout ',
    latest.ok
      ? `${latest.value.items.length} of ${latest.value.total}: ${latest.value.items.map((i) => `${i.id} ${i.status}`).join(', ')}`
      : describeFailure(latest.error),
  );

  // 3. The types allow any number, the server allows 1–50: a runtime rule (Session 11).
  const tooMany = await client.listIncidents({ limit: 500 });
  console.log(
    'limit 500',
    tooMany.ok ? 'accepted?!' : describeFailure(tooMany.error),
  );

  // 4. POST a typed request body.
  const created = await client.createIncident({
    service: 'inventory-api',
    title: 'Cache degraded, serving from db',
    severity: 'minor',
    tags: ['cache'],
  });
  console.log(
    'created  ',
    created.ok
      ? `${created.value.id} ${created.value.status} at ${created.value.openedAt}`
      : describeFailure(created.error),
  );

  // 5. The caller cancels: the same signal goes through the client into fetch.
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 100);
  const cancelled = await client.getServiceStatus('inventory-api', {
    signal: controller.signal,
  });
  console.log(
    'cancel   ',
    cancelled.ok ? 'finished first' : describeFailure(cancelled.error),
  );
  return 0;
}

process.exitCode = await main();
