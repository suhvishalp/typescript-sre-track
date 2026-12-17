/**
 * Session 08 · Code-along 1 — Utility types: derive new types from one source of truth
 *
 * Run it:    npm run lab -- 08 walk 1
 * Check it:  npm run typecheck
 *
 * Hover over every new type name: the editor shows what the checker worked out.
 * Open helpers/incident.ts first: Incident is the source of truth for the whole session.
 */
import {
  incident,
  type Incident,
  type ServiceName,
} from './helpers/incident.js';

// STEP 1.1 — Pick<T, Keys>: keep only the properties you name.
// TODO: type IncidentSummary = Pick<Incident, 'id' | 'service' | 'status'>;
//
//       const summary: IncidentSummary = {
//         id: incident.id,
//         service: incident.service,
//         status: incident.status,
//       };
//       console.log('1.1 summary:', summary);

// STEP 1.2 — Omit<T, Keys>: everything except the properties you name.
// TODO: type NewIncident = Omit<Incident, 'id' | 'status' | 'openedAt' | 'updatedAt'>;
//
//       const draft: NewIncident = {
//         service: 'payments-api',
//         title: 'Card authorisations failing',
//         severity: 'critical',
//         tags: ['pager'],
//       };
//       console.log('1.2 draft has:', Object.keys(draft).join(', '));

// TRY 1.2 — add id: 'INC-9999' to draft above. What does the checker say?

// STEP 1.3 — Partial<T> makes every property optional; Required<T> makes every property required.
// TODO: type IncidentPatch = Partial<Incident>;
//       const patch: IncidentPatch = { status: 'acknowledged', assignee: 'sam' };
//       const patched: Incident = { ...incident, ...patch };
//       console.log('1.3 patched:', patched.status, patched.assignee);
//
//       type AssignedIncident = Required<Incident>;
//       const assigned: AssignedIncident = { ...incident, assignee: 'sam' };
//       console.log('1.3 on it:', assigned.assignee.toUpperCase());

// TRY 1.3 — Required<Incident> insists on assignee. Uncomment the next line:
// const unassigned: AssignedIncident = { ...incident };

// STEP 1.4 — Readonly<T>: no property can be reassigned.
// TODO: const snapshot: Readonly<Incident> = incident;
//       console.log('1.4 snapshot status:', snapshot.status);

// TRY 1.4 — Readonly<Incident> refuses every assignment. Uncomment the next line:
// snapshot.status = 'resolved';

// STEP 1.5 — Record<Keys, Value>: an object with exactly these keys, all with the same value type.
// TODO: const sloTargetMs: Record<ServiceName, number> = {
//         'checkout-api': 300,
//         'inventory-api': 300,
//         'payments-api': 250,
//       };
//       for (const [service, ms] of Object.entries(sloTargetMs)) {
//         console.log('1.5', service.padEnd(14), ms, 'ms');
//       }

// TRY 1.5 — delete the 'payments-api' line above. Then put it back and add 'search-api': 200.

// Keeps lint quiet until you use the imports. Delete these two lines when you are done.
void incident;
export type { Incident, ServiceName };
