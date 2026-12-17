import { assertNever } from './checks.js';
import type { Incident } from './types.js';

// TODO 5 (done) — one variant per event, each with only the fields it needs.
export type IncidentEvent =
  | { type: 'acknowledge'; assignee: string; at: string }
  | { type: 'mitigate'; at: string }
  | { type: 'resolve'; resolution: string; at: string }
  | { type: 'reopen'; at: string };

/** The result of a transition: the new incident, or why the event was refused. Finished. */
export type TransitionResult =
  { ok: true; incident: Incident } | { ok: false; error: string };

function refuse(incident: Incident, event: IncidentEvent): TransitionResult {
  return {
    ok: false,
    error: `cannot ${event.type} an incident that is ${incident.status}`,
  };
}

// TODO 6 (done) — apply an event. Never mutate the input, never throw for a wrong event.
export function transition(
  incident: Incident,
  event: IncidentEvent,
): TransitionResult {
  const from = incident.status;
  switch (event.type) {
    case 'acknowledge':
      if (from !== 'open') return refuse(incident, event);
      return {
        ok: true,
        incident: {
          ...incident,
          status: 'acknowledged',
          assignee: event.assignee,
          updatedAt: event.at,
        },
      };
    case 'mitigate':
      if (from !== 'acknowledged') return refuse(incident, event);
      return {
        ok: true,
        incident: { ...incident, status: 'mitigated', updatedAt: event.at },
      };
    case 'resolve':
      if (from !== 'acknowledged' && from !== 'mitigated') {
        return refuse(incident, event);
      }
      return {
        ok: true,
        incident: {
          ...incident,
          status: 'resolved',
          resolution: event.resolution,
          updatedAt: event.at,
        },
      };
    case 'reopen':
      if (from !== 'resolved') return refuse(incident, event);
      return {
        ok: true,
        incident: {
          ...incident,
          status: 'open',
          resolution: undefined,
          updatedAt: event.at,
        },
      };
    default:
      return assertNever(event);
  }
}
