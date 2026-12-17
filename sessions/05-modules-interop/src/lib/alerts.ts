// Alert formatting and paging, on top of the vendor's pager SDK.
import { triggerPage } from '../vendor/pager.js';
import type { PageReceipt } from '../vendor/pager.js';
import type { Alert } from './types.js';

// Our severities → the vendor's. `as const` keeps each value as a literal type the vendor accepts;
// without it the values are just `string`.
const PAGER_SEVERITY = {
  critical: 'critical',
  major: 'error',
  minor: 'warning',
} as const;

/** One line for the incident channel: '[MAJOR] inventory-api: p95 412ms over SLO (INC-1001)'. */
export function formatAlert(alert: Alert): string {
  const tag = alert.severity.toUpperCase();
  const suffix = alert.incidentId ? ` (${alert.incidentId})` : '';
  return `[${tag}] ${alert.service}: ${alert.message}${suffix}`;
}

/** Page the on-call engineer. Minor alerts don't page anyone: returns undefined. */
export function pageFor(
  alert: Alert,
  routingKey: string,
): PageReceipt | undefined {
  if (alert.severity === 'minor') return undefined;
  return triggerPage(routingKey, {
    summary: formatAlert(alert),
    severity: PAGER_SEVERITY[alert.severity],
    source: alert.service,
  });
}
