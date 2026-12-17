/**
 * Session 07 · Code-along 1 — Why generics
 *
 * Run it:    npm run lab -- 07 walk 1
 * Check it:  npm run typecheck
 *
 * Delete the two lines at the bottom of this file before you start.
 */
import { checks, incidents } from './helpers/incidents.js';

// STEP 1.1 — any: it compiles, and the type is lost. Typos get through.
// TODO: // eslint-disable-next-line @typescript-eslint/no-explicit-any
//       function firstAny(items: readonly any[]): any {
//         return items[0];
//       }
//       const a = firstAny(incidents);
//       console.log('1.1 firstAny title:', a.titel); // misspelt, and nobody complains

// STEP 1.2 — unknown: safe, but you can't use the result without checking it first.
// TODO: function firstUnknown(items: readonly unknown[]): unknown {
//         return items[0];
//       }
//       const b = firstUnknown(incidents);
//       console.log('1.2 firstUnknown gives back:', typeof b);
// TRY 1.2 — uncomment: the checker refuses, because b could be anything.
// console.log(b.title);

// STEP 1.3 — a type parameter: the caller's type flows through to the result.
// TODO: function first<T>(items: readonly T[]): T | undefined {
//         return items[0];
//       }
//       const incident = first(incidents); // hover: T is inferred as Incident
//       const check = first(checks); // hover: T is inferred as HealthCheck
//       console.log('1.3 first incident:', incident?.title);
//       console.log('1.3 first check:', check?.latencyMs, 'ms');
//       console.log('1.3 explicit type argument:', first<number>([300, 250]));
// TRY 1.3 — uncomment: an explicit type argument is checked against the values.
// first<number>(['300']);
// TRY 1.3 — uncomment: the typo is caught now.
// console.log(incident?.titel);

// STEP 1.4 — more than one type parameter.
// TODO: function groupBy<T, K>(items: readonly T[], keyOf: (item: T) => K): Map<K, T[]> {
//         const groups = new Map<K, T[]>();
//         for (const item of items) {
//           const key = keyOf(item);
//           const group = groups.get(key);
//           if (group) group.push(item);
//           else groups.set(key, [item]);
//         }
//         return groups;
//       }
//
//       function mapValues<K, V, R>(map: Map<K, V>, fn: (value: V) => R): Map<K, R> {
//         const result = new Map<K, R>();
//         for (const [key, value] of map) result.set(key, fn(value));
//         return result;
//       }
//
//       const byService = groupBy(incidents, (i) => i.service); // hover: Map<ServiceName, Incident[]>
//       const counts = mapValues(byService, (list) => list.length); // hover: Map<ServiceName, number>
//       console.log('1.4 incidents per service:', Object.fromEntries(counts));
//       const bySeverity = groupBy(incidents, (i) => i.severity);
//       console.log('1.4 critical:', bySeverity.get('critical')?.map((i) => i.id));

// Delete these two lines when you start: they only keep the linter quiet about unused imports.
void [checks, incidents];
