// Domain types for Lab 4. This file is finished: read it, don't change it.

export type Severity = 'critical' | 'major' | 'minor';
export type IncidentStatus = 'open' | 'acknowledged' | 'mitigated' | 'resolved';

export interface Incident {
  readonly id: string; // 'INC-1001'
  service: string;
  title: string;
  severity: Severity;
  status: IncidentStatus;
  openedAt: string; // ISO 8601, e.g. '2026-12-16T09:00:00.000Z'
  updatedAt: string;
  assignee?: string; // set when someone acknowledges the incident
  resolution?: string; // set when the incident is resolved
  readonly tags: readonly string[];
}

/** One health-check probe. status 0 means the probe got no response at all. */
export interface HealthCheck {
  service: string;
  status: number;
  latencyMs: number;
}
