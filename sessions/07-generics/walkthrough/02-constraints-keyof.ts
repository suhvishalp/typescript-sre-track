/**
 * Session 07 · Code-along 2 — Constraints, keyof and indexed access
 *
 * Run it:    npm run lab -- 07 walk 2
 * Check it:  npm run typecheck
 *
 * Delete the two lines at the bottom of this file before you start.
 */
import { checks, incidents, type Incident } from './helpers/incidents.js';

// STEP 2.1 — a constraint: T can be any type, as long as it has latencyMs: number.
// TODO: function slowest<T extends { latencyMs: number }>(items: readonly T[]): T | undefined {
//         let worst: T | undefined;
//         for (const item of items) {
//           if (worst === undefined || item.latencyMs > worst.latencyMs) worst = item;
//         }
//         return worst;
//       }
//       const worst = slowest(checks); // hover: HealthCheck | undefined, the full type comes back
//       console.log('2.1 slowest:', worst?.service, worst?.latencyMs, 'ms');
//       const probes = [
//         { region: 'eu-west-1', latencyMs: 180 },
//         { region: 'us-east-1', latencyMs: 240 },
//       ];
//       console.log('2.1 slowest region:', slowest(probes)?.region);
// TRY 2.1 — uncomment: incidents have no latencyMs.
// slowest(incidents);

// STEP 2.2 — keyof: the union of a type's property names.
// TODO: type IncidentKey = keyof Incident; // hover it
//       const column: IncidentKey = 'severity';
//       console.log('2.2 a key of Incident:', column);
// TRY 2.2 — uncomment: not a property of Incident.
// const typo: IncidentKey = 'sev';

// STEP 2.3 — indexed access: T[K] is the type of property K of T.
// TODO: type IncidentSeverity = Incident['severity']; // hover it
//       const worstCase: IncidentSeverity = 'critical';
//       console.log("2.3 Incident['severity'] allows:", worstCase);
//
//       function getField<T, K extends keyof T>(item: T, key: K): T[K] {
//         return item[key];
//       }
//       const firstIncident = incidents[0];
//       if (firstIncident) {
//         const severity = getField(firstIncident, 'severity'); // hover: Severity
//         const tags = getField(firstIncident, 'tags'); // hover: readonly string[]
//         console.log('2.3 getField:', severity, tags.length);
//       }

// STEP 2.4 — keyof in real helpers: pluck a column, sort by a column.
// TODO: function pluck<T, K extends keyof T>(items: readonly T[], key: K): T[K][] {
//         return items.map((item) => item[key]);
//       }
//
//       function sortBy<T, K extends keyof T>(items: readonly T[], key: K): T[] {
//         return [...items].sort((x, y) => (x[key] < y[key] ? -1 : x[key] > y[key] ? 1 : 0));
//       }
//
//       console.log('2.4 ids:', pluck(incidents, 'id'));
//       console.log('2.4 latencies:', pluck(checks, 'latencyMs'));
//       console.log('2.4 oldest first:', pluck(sortBy(incidents, 'openedAt'), 'id'));
// TRY 2.4 — uncomment: Incident has no 'priority', so the key is rejected.
// sortBy(incidents, 'priority');

// Delete these two lines when you start: they only keep the linter quiet about unused imports.
void [checks, incidents];
export type { Incident };
