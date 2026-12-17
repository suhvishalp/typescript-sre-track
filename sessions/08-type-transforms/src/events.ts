/**
 * Session 08 · Lab 7 — A typed event map and emitter  (trainer's finished version)
 *
 * Task 2 lives in this file.
 */
import type {
  Incident,
  IncidentSummary,
  ServiceName,
  UpdateIncident,
} from './incident.js';

/** 2a — One event per service: 'check.checkout-api.down', and so on. The payload names that same service. */
export type CheckDownEvents = {
  [S in ServiceName as `check.${S}.down`]: {
    service: S;
    status: number;
    latencyMs: number;
  };
};

/** 2a — Every event name, and the payload that goes with it. */
export type IncidentEvents = {
  'incident.opened': Incident;
  'incident.updated': { id: string; patch: UpdateIncident };
  'incident.resolved': IncidentSummary;
} & CheckDownEvents;

/** 2b — The union of all event names. */
export type EventName = keyof IncidentEvents;

export type Handler<P> = (payload: P) => void;

export interface Emitter<Events> {
  on<K extends keyof Events>(name: K, handler: Handler<Events[K]>): void;
  emit<K extends keyof Events>(name: K, payload: Events[K]): void;
}

/** 2c — Handlers run in the order they were registered; an event nobody listens to is ignored. */
export function createEmitter<Events extends object>(): Emitter<Events> {
  const handlers: { [K in keyof Events]?: Handler<Events[K]>[] } = {};
  return {
    on(name, handler) {
      (handlers[name] ??= []).push(handler);
    },
    emit(name, payload) {
      for (const handler of handlers[name] ?? []) handler(payload);
    },
  };
}
