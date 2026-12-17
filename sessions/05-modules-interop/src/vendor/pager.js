// Vendor SDK for the paging service. Pretend this came from npm: you don't edit it.
// Lab task 4: describe it for the checker in pager.d.ts, next to this file.

/** Version of the paging API this SDK talks to. */
export const PAGER_API_VERSION = 2;

let sequence = 0;

/**
 * Queue a page for the on-call engineer.
 *   routingKey  a string that starts with 'rk_' (one key per service)
 *   event       { summary: string, severity: 'critical' | 'error' | 'warning' | 'info', source?: string }
 * Returns a receipt: { status: 'queued', dedupKey: string, severity, summary }.
 * Throws an Error when the routing key doesn't start with 'rk_'.
 */
export function triggerPage(routingKey, event) {
  if (!routingKey.startsWith('rk_')) {
    throw new Error(`pager: invalid routing key '${routingKey}'`);
  }
  sequence += 1;
  return {
    status: 'queued',
    dedupKey: `${routingKey}-${sequence}`,
    severity: event.severity,
    summary: event.summary,
  };
}
