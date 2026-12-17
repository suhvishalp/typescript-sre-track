/**
 * Session 03 · Lab 3 — the on-call data contracts
 *
 * Type aliases name the unions; interfaces describe the object shapes.
 * Task 1 is in this file: TODO 1a, 1b and 1c.
 */

export type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
export type Severity = 'critical' | 'major' | 'minor';
export type IncidentStatus = 'open' | 'acknowledged' | 'mitigated' | 'resolved';

/** Returns the current time as an ISO 8601 string. Inject a fixed one in tests. */
export type Clock = () => string;

/** The real clock. Functions use it when the caller does not pass one. */
export const systemClock: Clock = () => new Date().toISOString();

/** One probe result. `status` 0 means the service did not answer. */
export interface HealthCheck {
  service: ServiceName;
  status: number;
  latencyMs: number;
  checkedAt: string;
}

// TODO 1c — write and export `interface Service`, a service in the fleet:
//   name       ServiceName, readonly (a service is never renamed)
//   team       string
//   sloMs      number
//   dependsOn  an optional, readonly list of ServiceName

// TODO 1a — tighten this contract:
//   - `id` can never change after the incident is created          → readonly
//   - `tags` can't be replaced, and the list can't be pushed to    → readonly, and a readonly array
//   - `assignee` may be missing entirely (a new incident has none) → optional, not `| undefined`
export interface Incident {
  id: string; // 'INC-1001'
  service: ServiceName;
  title: string;
  severity: Severity;
  status: IncidentStatus;
  openedAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  assignee: string | undefined;
  tags: string[];
}

// TODO 1b — what a caller must give to open an incident.
//   `severity` is already optional (openIncident will default it to 'minor').
//   Add `tags`: optional, a readonly list of strings (openIncident will default it to []).
export interface NewIncident {
  service: ServiceName;
  title: string;
  severity?: Severity; // defaults to 'minor'
}
