/**
 * Module 05 · Hand-written decoders for the status API (given — you don't change this file).
 *
 * Each decoder takes `unknown` (what JSON.parse really returns) and proves the shape.
 */
export type HealthStatus = 'ok' | 'degraded' | 'down';
export type Service = { name: string; tier: 'critical' | 'standard' };
export type Health = {
  status: HealthStatus;
  version: string;
  checks: Record<string, HealthStatus>;
};
export type Severity = 'sev1' | 'sev2' | 'sev3';
export type Incident = {
  id: string;
  service: string;
  severity: Severity;
  summary: string;
  status: 'open' | 'resolved';
  openedAt: string;
};
export type IncidentPage = { items: Incident[]; next: number | null };

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isOneOf<T extends string>(
  value: unknown,
  options: readonly T[],
): value is T {
  return (
    typeof value === 'string' && (options as readonly string[]).includes(value)
  );
}

const healthStatuses = ['ok', 'degraded', 'down'] as const;

export function isService(value: unknown): value is Service {
  return (
    isRecord(value) &&
    typeof value.name === 'string' &&
    value.name.length > 0 &&
    isOneOf(value.tier, ['critical', 'standard'])
  );
}

export function isServiceList(
  value: unknown,
): value is { services: Service[] } {
  return (
    isRecord(value) &&
    Array.isArray(value.services) &&
    value.services.every(isService)
  );
}

export function isHealth(value: unknown): value is Health {
  return (
    isRecord(value) &&
    isOneOf(value.status, healthStatuses) &&
    typeof value.version === 'string' &&
    isRecord(value.checks) &&
    Object.values(value.checks).every((check) => isOneOf(check, healthStatuses))
  );
}

export function isIncident(value: unknown): value is Incident {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.service === 'string' &&
    isOneOf(value.severity, ['sev1', 'sev2', 'sev3']) &&
    typeof value.summary === 'string' &&
    isOneOf(value.status, ['open', 'resolved']) &&
    typeof value.openedAt === 'string'
  );
}

export function isIncidentPage(value: unknown): value is IncidentPage {
  return (
    isRecord(value) &&
    Array.isArray(value.items) &&
    value.items.every(isIncident) &&
    (value.next === null ||
      (typeof value.next === 'number' && Number.isSafeInteger(value.next)))
  );
}
