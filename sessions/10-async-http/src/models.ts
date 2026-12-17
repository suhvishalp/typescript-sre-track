/**
 * Session 10 · Lab 9 — The response models (given: you don't change this file).
 *
 * These describe what the fleet status API sends back. They are the same shapes
 * as the rest of the course. Requests (IncidentQuery, NewIncident) are yours to
 * write, in status-client.ts.
 */
export type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
export type Severity = 'critical' | 'major' | 'minor';
export type IncidentStatus = 'open' | 'acknowledged' | 'mitigated' | 'resolved';

export interface Incident {
  readonly id: string; // 'INC-1001'
  service: ServiceName;
  title: string;
  severity: Severity;
  status: IncidentStatus;
  openedAt: string; // ISO 8601
  updatedAt: string;
  assignee?: string;
  readonly tags: readonly string[];
}

/** GET /services/:name/status */
export interface ServiceStatus {
  service: ServiceName;
  state: 'ok' | 'degraded' | 'down';
  version: string;
  checkedAt: string;
}

/** GET /incidents?… */
export interface IncidentList {
  items: Incident[];
  /** How many incidents matched the filters, before `limit` was applied. */
  total: number;
}

/** The same Result type as Session 07: success carries a value, failure carries an error. */
export type Result<T, E = Error> =
  { ok: true; value: T } | { ok: false; error: E };

export const serviceNames: readonly ServiceName[] = [
  'checkout-api',
  'inventory-api',
  'payments-api',
];
export const severities: readonly Severity[] = ['critical', 'major', 'minor'];
export const incidentStatuses: readonly IncidentStatus[] = [
  'open',
  'acknowledged',
  'mitigated',
  'resolved',
];
