/**
 * Session 08 · Lab 7 — Incident DTOs derived from one source of truth
 *
 * Tasks 1 and 3 live in this file. Task 2 is in events.ts.
 * Rule for the whole lab: derive every type from Incident. Don't copy property lists by hand.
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

/**
 * TODO 1a — What a caller sends to open an incident.
 * Everything in Incident except the ServerManaged fields; severity and tags are optional.
 * Hint: Omit the ServerManaged fields, then make 'severity' | 'tags' optional with Optional<…>.
 */
export type CreateIncident = Partial<Incident>;

/**
 * TODO 1a — What a caller sends to change an incident: any of title, severity, status, assignee.
 * Never the id, the service, the tags or the timestamps. Hint: Partial of a Pick.
 */
export type UpdateIncident = Partial<Incident>;

/** TODO 1a — The short form for lists and notifications: id, service, severity, status. */
export type IncidentSummary = Incident;

/**
 * TODO 1b — Build a full incident from the caller's input.
 * The system sets id, status 'open', openedAt and updatedAt (both `now`).
 * severity defaults to 'major' and tags to [] when the caller leaves them out.
 */
export function createIncident(
  input: CreateIncident,
  id: string,
  now: string,
): Incident {
  void [input, id, now];
  throw new Error('TODO 1b: createIncident');
}

/**
 * TODO 1c — Return a NEW incident with the patch applied and updatedAt set to `now`.
 * Don't change the incident you were given.
 */
export function applyUpdate(
  incident: Incident,
  patch: UpdateIncident,
  now: string,
): Incident {
  void [patch, now];
  return incident;
}

/** TODO 1d — Keep only the summary fields (no extra properties in the result). */
export function summarize(incident: Incident): IncidentSummary {
  return incident;
}

// ── Task 3 · Per-service tables ─────────────────────────────────────────────

/** TODO 3a — One number per service: every service, and nothing else. Hint: Record. */
export type SloTable = { [service: string]: number };

export const sloTargetsMs: SloTable = {
  'checkout-api': 300,
  'inventory-api': 300,
  'payments-api': 250,
};

/** TODO 3b — How many incidents are not resolved yet, for every service (0 when quiet). */
export function countOpenByService(incidents: readonly Incident[]): SloTable {
  void incidents;
  return {};
}
