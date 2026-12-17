/**
 * Session 10 · Lab 9 — Minimal decoders (given: you don't change this file).
 *
 * `response.json()` gives you `any`. These type predicates take `unknown` and
 * check just enough of the shape to make the static type honest. They are
 * deliberately small: Session 11 replaces them with full runtime validation
 * (Zod schemas and actionable error messages).
 */
import {
  incidentStatuses,
  serviceNames,
  severities,
  type Incident,
  type IncidentList,
  type ServiceStatus,
} from './models.js';

/** A decoder is a type predicate over unknown. */
export type Decoder<T> = (value: unknown) => value is T;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isOneOf<T extends string>(
  value: unknown,
  options: readonly T[],
): value is T {
  return (
    typeof value === 'string' && options.some((option) => option === value)
  );
}

export const isServiceStatus: Decoder<ServiceStatus> = (
  value,
): value is ServiceStatus =>
  isRecord(value) &&
  isOneOf(value.service, serviceNames) &&
  isOneOf(value.state, ['ok', 'degraded', 'down']) &&
  typeof value.version === 'string' &&
  typeof value.checkedAt === 'string';

export const isIncident: Decoder<Incident> = (value): value is Incident =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  isOneOf(value.service, serviceNames) &&
  typeof value.title === 'string' &&
  isOneOf(value.severity, severities) &&
  isOneOf(value.status, incidentStatuses) &&
  typeof value.openedAt === 'string' &&
  typeof value.updatedAt === 'string' &&
  Array.isArray(value.tags);

export const isIncidentList: Decoder<IncidentList> = (
  value,
): value is IncidentList =>
  isRecord(value) &&
  Array.isArray(value.items) &&
  value.items.every(isIncident) &&
  typeof value.total === 'number';
