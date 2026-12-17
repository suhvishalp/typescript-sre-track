/**
 * Session 10 · Code-along helpers (given: read them, don't edit them).
 *
 * Everything here is offline: no sockets, no real network. The fake fetches have
 * exactly the type of the real one, `typeof fetch`, so the code you write against
 * them works unchanged against a real server.
 */
export { mockFetch } from '../../src/server.js';

export interface HealthCheck {
  service: string;
  status: number; // 0 = no response
  latencyMs: number;
}

const fleet: Record<string, HealthCheck> = {
  'checkout-api': { service: 'checkout-api', status: 200, latencyMs: 123 },
  'inventory-api': { service: 'inventory-api', status: 200, latencyMs: 412 },
  'payments-api': { service: 'payments-api', status: 503, latencyMs: 87 },
};

/** Resolve after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Pretend to probe a service. Answers after 100 ms; rejects for a service it doesn't know. */
export async function probe(service: string): Promise<HealthCheck> {
  await sleep(100);
  const check = fleet[service];
  if (check === undefined) throw new Error(`no route to ${service}`);
  return check;
}

/** Pretend to ask the incident API how many incidents are open. Answers after 100 ms. */
export async function countOpenIncidents(): Promise<number> {
  await sleep(100);
  return 1;
}

/** Milliseconds since `start`, rounded to the nearest 100 so the output is stable. */
export function elapsed(start: number): string {
  return `~${Math.round((performance.now() - start) / 100) * 100} ms`;
}

/** No response at all: the real fetch rejects like this when the host is down. */
export const offlineFetch: typeof fetch = async () => {
  throw new TypeError('fetch failed');
};

/** A load balancer's error page: status 502, HTML body. */
export const gatewayFetch: typeof fetch = async () =>
  new Response('<html>502 Bad Gateway</html>', { status: 502 });

/** Status 200, but a maintenance page instead of JSON. */
export const maintenanceFetch: typeof fetch = async () =>
  new Response('<html>Down for maintenance</html>', { status: 200 });
