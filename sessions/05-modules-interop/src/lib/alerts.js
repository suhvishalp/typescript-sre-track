// TODO 4: convert this file to TypeScript (alerts.ts). The vendor's pager.js has no types, so the
// import from '../vendor/pager.js' fails until you write src/vendor/pager.d.ts (see the README).

// Alert formatting and paging, on top of the vendor's pager SDK.
import { triggerPage } from '../vendor/pager.js';

// Our severities → the vendor's.
const PAGER_SEVERITY = {
  critical: 'critical',
  major: 'error',
  minor: 'warning',
};

/**
 * One line for the incident channel: '[MAJOR] inventory-api: p95 412ms over SLO (INC-1001)'.
 *   alert  { service, severity: 'critical' | 'major' | 'minor', message, incidentId? }
 */
export function formatAlert(alert) {
  const tag = alert.severity.toUpperCase();
  const suffix = alert.incidentId ? ` (${alert.incidentId})` : '';
  return `[${tag}] ${alert.service}: ${alert.message}${suffix}`;
}

/** Page the on-call engineer. Minor alerts don't page anyone: returns undefined. */
export function pageFor(alert, routingKey) {
  if (alert.severity === 'minor') return undefined;
  return triggerPage(routingKey, {
    summary: formatAlert(alert),
    severity: PAGER_SEVERITY[alert.severity],
    source: alert.service,
  });
}
