// The incident model for the Session 08 code-alongs. You don't edit this file; you derive new types from it.

/** The services we are on call for. */
export type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';

/** How bad it is. Critical pages someone; minor waits for office hours. */
export type Severity = 'critical' | 'major' | 'minor';

/** Where an incident is in its life. */
export type IncidentStatus = 'open' | 'acknowledged' | 'mitigated' | 'resolved';

/** One incident: the single source of truth every other type in this session is derived from. */
export interface Incident {
  /** Assigned by the system, never by a caller: 'INC-1001'. */
  readonly id: string;
  service: ServiceName;
  title: string;
  severity: Severity;
  status: IncidentStatus;
  /** ISO 8601, for example '2026-12-16T09:00:00.000Z'. */
  openedAt: string;
  updatedAt: string;
  /** Who is working on it. Missing until someone picks it up. */
  assignee?: string;
  readonly tags: readonly string[];
}

/** One health-check result. status 0 means "no response". */
export interface HealthCheck {
  service: string;
  status: number;
  latencyMs: number;
}

/** A real incident from the on-call log. */
export const incident: Incident = {
  id: 'INC-1001',
  service: 'checkout-api',
  title: 'p95 latency over 300 ms',
  severity: 'major',
  status: 'open',
  openedAt: '2026-12-16T09:00:00.000Z',
  updatedAt: '2026-12-16T09:00:00.000Z',
  tags: ['latency', 'slo'],
};

const lastKnown: Record<ServiceName, HealthCheck> = {
  'checkout-api': { service: 'checkout-api', status: 200, latencyMs: 123 },
  'inventory-api': { service: 'inventory-api', status: 200, latencyMs: 412 },
  'payments-api': { service: 'payments-api', status: 503, latencyMs: 87 },
};

/**
 * Probe a service's health endpoint. (A stand-in: it answers from a fixed table after a short
 * pause, so the code-along works offline.)
 */
export async function fetchStatus(
  service: ServiceName,
  timeoutMs = 2000,
): Promise<HealthCheck> {
  await new Promise((resolve) => setTimeout(resolve, Math.min(timeoutMs, 10)));
  return lastKnown[service];
}
