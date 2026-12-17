/**
 * Session 03 · Lab 3 — the on-call data contracts  (trainer's finished version)
 *
 * Type aliases name the unions; interfaces describe the object shapes.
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

// TODO 1c (done) — a service in the fleet.
export interface Service {
  readonly name: ServiceName;
  team: string;
  sloMs: number;
  dependsOn?: readonly ServiceName[];
}

// TODO 1a (done) — id and tags can't change after creation; assignee may be missing.
export interface Incident {
  readonly id: string; // 'INC-1001'
  service: ServiceName;
  title: string;
  severity: Severity;
  status: IncidentStatus;
  openedAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  assignee?: string;
  readonly tags: readonly string[];
}

// TODO 1b (done) — what a caller must give to open an incident.
export interface NewIncident {
  service: ServiceName;
  title: string;
  severity?: Severity; // defaults to 'minor'
  tags?: readonly string[]; // defaults to []
}
