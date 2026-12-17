// TODO 6 needs assertNever: uncomment this import when you write the switch.
// import { assertNever } from './checks.js';
import type { Incident } from './types.js';

// TODO 5 — IncidentEvent is a bag of optionals too: { type: 'acknowledge' } without an assignee compiles.
// Replace it with a discriminated union on `type`. Every event has `at` (an ISO time string):
//   acknowledge → assignee: string
//   mitigate    → nothing else
//   resolve     → resolution: string
//   reopen      → nothing else
export type IncidentEvent = {
  type: string;
  at: string;
  assignee?: string;
  resolution?: string;
};

/** The result of a transition: the new incident, or why the event was refused. Finished. */
export type TransitionResult =
  { ok: true; incident: Incident } | { ok: false; error: string };

// TODO 6 — apply an event with a switch on event.type, ending in `default: return assertNever(event);`
// Allowed transitions (anything else is refused):
//   acknowledge: open                    → acknowledged, and set assignee
//   mitigate:    acknowledged            → mitigated
//   resolve:     acknowledged, mitigated → resolved, and set resolution
//   reopen:      resolved                → open, and set resolution to undefined
// Every accepted event sets updatedAt to event.at.
// Return a NEW incident ({ ...incident, status: … }); never change the one you were given.
// A refused event returns { ok: false, error: 'cannot <event type> an incident that is <status>' }
// instead of throwing, for example 'cannot mitigate an incident that is open'.
export function transition(
  incident: Incident,
  event: IncidentEvent,
): TransitionResult {
  void event; // delete this line when you use event
  return { ok: true, incident };
}
