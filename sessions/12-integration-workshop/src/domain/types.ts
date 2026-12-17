// The incident domain: types and the two small rules everything else relies on.
// Finished: nothing to change in this file. No I/O here: no files, no process, no console.

export type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
export type Severity = 'critical' | 'major' | 'minor';
export type IncidentStatus = 'open' | 'acknowledged' | 'mitigated' | 'resolved';

export const SERVICES: readonly ServiceName[] = [
  'checkout-api',
  'inventory-api',
  'payments-api',
];
export const SEVERITIES: readonly Severity[] = ['critical', 'major', 'minor'];
/** In workflow order: a status can only move forward along this list. */
export const STATUSES: readonly IncidentStatus[] = [
  'open',
  'acknowledged',
  'mitigated',
  'resolved',
];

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

/** Session 08's DTOs. Create: what a caller may send (severity defaults to 'major'). */
export type CreateIncident = Pick<Incident, 'service' | 'title'> &
  Partial<Pick<Incident, 'severity' | 'assignee' | 'tags'>>;

/** Update: the fields a caller may change. Never the id, the status history or the timestamps. */
export type UpdateIncident = Partial<
  Pick<Incident, 'title' | 'severity' | 'status' | 'assignee'>
>;

/** Filters for listing. A missing field means "any". */
export type IncidentFilter = Partial<Pick<Incident, 'status' | 'service'>>;

/** Sessions 07–11: success or a typed error, never a thrown exception. */
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

/** What can go wrong in the workflow (Session 09). */
export type WorkflowError =
  | { kind: 'not-found'; id: string }
  | {
      kind: 'invalid-transition';
      id: string;
      from: IncidentStatus;
      to: IncidentStatus;
    };

/** Status only moves forward (staying the same is fine): open → acknowledged → mitigated → resolved. */
export function canTransition(
  from: IncidentStatus,
  to: IncidentStatus,
): boolean {
  return STATUSES.indexOf(to) >= STATUSES.indexOf(from);
}

/** The next free id: 'INC-1001' for an empty store, otherwise one more than the highest. */
export function nextIncidentId(existing: readonly Incident[]): string {
  const numbers = existing.map((incident) => Number(incident.id.slice(4)));
  return `INC-${Math.max(1000, ...numbers) + 1}`;
}
