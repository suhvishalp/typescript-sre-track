/**
 * Session 08 · Lab 7 — A typed event map and emitter
 *
 * Task 2 lives in this file.
 */
import type {
  Incident,
  IncidentSummary,
  ServiceName,
  UpdateIncident,
} from './incident.js';

/**
 * TODO 2a — One event per service: 'check.checkout-api.down', 'check.inventory-api.down',
 * 'check.payments-api.down'. Each payload is { service, status, latencyMs } where service is
 * that same service. Hint: a mapped type over ServiceName, with `as` and a template literal.
 */
export type CheckDownEvents = { [name: string]: unknown };

/**
 * TODO 2a — Every event name, and the payload that goes with it:
 *   'incident.opened'    → Incident
 *   'incident.updated'   → { id: string; patch: UpdateIncident }
 *   'incident.resolved'  → IncidentSummary
 *   …plus every event in CheckDownEvents (hint: intersection, &).
 */
// `any` switches checking off, so this stub accepts every name and every payload.
// Replace it, and delete these comment lines with it.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type IncidentEvents = Record<string, any>;

/** TODO 2b — The union of all event names. */
export type EventName = string;

export type Handler<P> = (payload: P) => void;

/** Already done: `on` and `emit` only accept names from Events, and the payload type that goes with each. */
export interface Emitter<Events> {
  on<K extends keyof Events>(name: K, handler: Handler<Events[K]>): void;
  emit<K extends keyof Events>(name: K, payload: Events[K]): void;
}

/**
 * TODO 2c — Keep a list of handlers per event name.
 * emit runs that event's handlers in the order they were registered; an event nobody listens to is ignored.
 * Hint: const handlers: { [K in keyof Events]?: Handler<Events[K]>[] } = {};
 */
export function createEmitter<Events extends object>(): Emitter<Events> {
  return {
    on() {},
    emit() {},
  };
}

// Keeps lint quiet until you use these types in TODO 2a. Delete this line when you are done.
export type { Incident, IncidentSummary, ServiceName, UpdateIncident };
