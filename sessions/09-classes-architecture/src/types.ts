// The incident domain. Complete: nothing to change in this file.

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

/** What a caller supplies to open an incident (Session 08's DTO idea). */
export type NewIncident = Pick<Incident, 'service' | 'title' | 'severity'> & {
  tags?: readonly string[];
};

/** Session 07's Result: success or a typed error, never a thrown exception. */
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export type WorkflowError =
  | { kind: 'not-found'; id: string }
  | {
      kind: 'invalid-transition';
      id: string;
      from: IncidentStatus;
      to: IncidentStatus;
    };
