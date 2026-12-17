/**
 * Session 04 · Code-along 1 — Literal types, unions, intersections, and narrowing with typeof / instanceof / in
 *
 * Run it:    npm run lab -- 04 walk 1
 * Check it:  npm run typecheck
 *
 * How to use the TODOs:
 *   "TODO (type it)"   type the code yourself: these are the TypeScript features we are learning.
 *   "TODO (uncomment)" select the lines and press Ctrl+/ (Cmd+/ on Mac): data and console output.
 * Keep TRY lines commented out unless you are trying them.
 */

// STEP 1.1 — literal types and unions: a type that allows only these exact strings.
// TODO (type it):
// type Severity = 'critical' | 'major' | 'minor';
// type IncidentStatus = 'open' | 'acknowledged' | 'mitigated' | 'resolved';
//
// const severity: Severity = 'major';
// let status: IncidentStatus = 'open';
// status = 'acknowledged';
// TODO (uncomment):
// console.log('1.1', severity, status);

// TRY 1.1a — a status that isn't in the union. What does the checker say?
// status = 'closed';
// TRY 1.1b — hover over each name: const keeps the literal type, let widens it to string.
// const fixed = 'critical';
// let loose = 'critical';

// STEP 1.2 — an intersection: every property of Incident AND every property of the extra object type.
// TODO (uncomment):
// interface Incident {
//   id: string;
//   service: string;
//   severity: Severity;
//   status: IncidentStatus;
// }
// TODO (type it):
// type EscalatedIncident = Incident & { escalatedTo: string };
// TODO (uncomment):
// const escalated: EscalatedIncident = {
//   id: 'INC-1001',
//   service: 'payments-api',
//   severity: 'critical',
//   status: 'open',
//   escalatedTo: 'payments-core',
// };
// console.log('1.2', escalated.id, 'escalated to', escalated.escalatedTo);

// TRY 1.2 — delete the escalatedTo line from the object above. What is missing?

// STEP 1.3 — typeof narrowing: a timeout from config can be 5000 or '30s'.
// TODO (type it):
// function toMs(timeout: number | string): number {
//   if (typeof timeout === 'number') {
//     return timeout; // here timeout is number
//   }
//   // here timeout is string: the number case has already returned
//   if (timeout.endsWith('ms')) return Number(timeout.slice(0, -2));
//   if (timeout.endsWith('s')) return Number(timeout.slice(0, -1)) * 1000;
//   return Number(timeout);
// }
// TODO (uncomment):
// console.log('1.3', toMs(5000), toMs('30s'), toMs('250ms'));

// TRY 1.3 — before the typeof check, add:  timeout.endsWith('s');   What does the checker say?

// STEP 1.4 — instanceof narrowing: anything can be thrown, so a caught value is unknown.
// TODO (type it):
// function describeFailure(error: unknown): string {
//   if (error instanceof Error) {
//     return `${error.name}: ${error.message}`; // here error is Error
//   }
//   if (typeof error === 'string') {
//     return `thrown string: ${error}`;
//   }
//   return `unknown failure: ${JSON.stringify(error)}`;
// }
// TODO (uncomment):
// try {
//   JSON.parse('{oops');
// } catch (error) {
//   console.log('1.4', describeFailure(error));
// }
// console.log('1.4', describeFailure('connection reset'));
// console.log('1.4', describeFailure({ code: 503 }));

// STEP 1.5 — in narrowing: two payload shapes arrive at the same webhook.
// TODO (uncomment):
// interface AlertPayload {
//   alertname: string;
//   labels: { service: string };
// }
// interface ProbePayload {
//   probe: string;
//   latencyMs: number;
// }
// TODO (type it):
// function summarise(payload: AlertPayload | ProbePayload): string {
//   if ('alertname' in payload) {
//     return `alert ${payload.alertname} on ${payload.labels.service}`; // AlertPayload
//   }
//   return `probe ${payload.probe} took ${payload.latencyMs} ms`; // ProbePayload
// }
// TODO (uncomment):
// console.log(
//   '1.5',
//   summarise({
//     alertname: 'HighErrorRate',
//     labels: { service: 'checkout-api' },
//   }),
// );
// console.log('1.5', summarise({ probe: 'inventory-api', latencyMs: 412 }));

export {};
