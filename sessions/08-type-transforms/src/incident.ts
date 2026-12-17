/**
 * Session 08 · Lab 7 — Incident DTOs derived from one source of truth  (trainer's finished version)
 *
 * Tasks 1 and 3 live in this file. Task 2 is in events.ts.
 */

export type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
export type Severity = 'critical' | 'major' | 'minor';
export type IncidentStatus = 'open' | 'acknowledged' | 'mitigated' | 'resolved';

/** The source of truth. Every other incident type in this lab is derived from it. */
export interface Incident {
  readonly id: string;
  service: ServiceName;
  title: string;
  severity: Severity;
  status: IncidentStatus;
  openedAt: string;
  updatedAt: string;
  assignee?: string;
  readonly tags: readonly string[];
}

/** The services, as a value you can loop over. */
export const services: readonly ServiceName[] = [
  'checkout-api',
  'inventory-api',
  'payments-api',
];

// ── Task 1 · DTOs ───────────────────────────────────────────────────────────

/** Fields the system sets. A caller never supplies them. */
export type ServerManaged = 'id' | 'status' | 'openedAt' | 'updatedAt';

/** Make only the keys K optional; leave every other property as it is. */
export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

/** 1a — What a caller sends to open an incident. */
export type CreateIncident = Optional<
  Omit<Incident, ServerManaged>,
  'severity' | 'tags'
>;

/** 1a — What a caller sends to change an incident. Never the id or the timestamps. */
export type UpdateIncident = Partial<
  Pick<Incident, 'title' | 'severity' | 'status' | 'assignee'>
>;

/** 1a — The short form for lists and notifications. */
export type IncidentSummary = Pick<
  Incident,
  'id' | 'service' | 'severity' | 'status'
>;

/** 1b — Build a full incident: the system sets id, status and timestamps; severity defaults to 'major'. */
export function createIncident(
  input: CreateIncident,
  id: string,
  now: string,
): Incident {
  return {
    ...input,
    severity: input.severity ?? 'major',
    tags: input.tags ?? [],
    id,
    status: 'open',
    openedAt: now,
    updatedAt: now,
  };
}

/** 1c — Return a new incident with the patch applied and updatedAt moved to now. */
export function applyUpdate(
  incident: Incident,
  patch: UpdateIncident,
  now: string,
): Incident {
  return { ...incident, ...patch, updatedAt: now };
}

/** 1d — Keep only the summary fields. */
export function summarize(incident: Incident): IncidentSummary {
  const { id, service, severity, status } = incident;
  return { id, service, severity, status };
}

// ── Task 3 · Per-service tables ─────────────────────────────────────────────

/** 3a — One number per service: every service, and nothing else. */
export type SloTable = Record<ServiceName, number>;

export const sloTargetsMs: SloTable = {
  'checkout-api': 300,
  'inventory-api': 300,
  'payments-api': 250,
};

/** 3b — How many incidents are not resolved yet, for every service (0 when quiet). */
export function countOpenByService(incidents: readonly Incident[]): SloTable {
  const counts: SloTable = {
    'checkout-api': 0,
    'inventory-api': 0,
    'payments-api': 0,
  };
  for (const incident of incidents) {
    if (incident.status !== 'resolved') counts[incident.service] += 1;
  }
  return counts;
}
