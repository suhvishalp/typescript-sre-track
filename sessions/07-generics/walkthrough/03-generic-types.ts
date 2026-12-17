/**
 * Session 07 · Code-along 3 — Generic types: Result<T, E> and Page<T>
 *
 * Run it:    npm run lab -- 07 walk 3
 * Check it:  npm run typecheck
 *
 * Delete the two lines at the bottom of this file before you start.
 */
import { checks, incidents, type Incident } from './helpers/incidents.js';

// STEP 3.1 — a generic type alias: success carries a T, failure carries an E.
// TODO: type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
//
//       function ok<T>(value: T): Result<T, never> {
//         return { ok: true, value };
//       }
//
//       function err<E>(error: E): Result<never, E> {
//         return { ok: false, error };
//       }

// STEP 3.2 — use it: the caller must check ok before touching value.
// TODO: function findIncident(id: string): Result<Incident, string> {
//         const found = incidents.find((incident) => incident.id === id);
//         return found ? ok(found) : err(`no incident with id ${id}`);
//       }
//
//       for (const id of ['INC-1002', 'INC-9999']) {
//         const result = findIncident(id);
//         if (result.ok) {
//           console.log('3.2 found:', result.value.id, result.value.severity);
//         } else {
//           console.log('3.2 error:', result.error);
//         }
//       }
// TRY 3.2 — uncomment: value only exists after you've checked ok.
// console.log(findIncident('INC-1002').value);

// STEP 3.3 — a generic interface: one page of any kind of item.
// TODO: interface Page<T> {
//         readonly items: readonly T[];
//         readonly page: number; // 1-based
//         readonly pageSize: number;
//         readonly total: number;
//         readonly hasNext: boolean;
//       }
//
//       function paginate<T>(items: readonly T[], page: number, pageSize: number): Page<T> {
//         const start = (page - 1) * pageSize;
//         return {
//           items: items.slice(start, start + pageSize),
//           page,
//           pageSize,
//           total: items.length,
//           hasNext: start + pageSize < items.length,
//         };
//       }
//
//       const page2 = paginate(incidents, 2, 2); // hover: Page<Incident>
//       console.log('3.3 page 2:', page2.items.map((i) => i.id), 'hasNext:', page2.hasNext);
//       const page3 = paginate(incidents, 3, 2);
//       console.log('3.3 page 3:', page3.items.map((i) => i.id), 'hasNext:', page3.hasNext);
//       const checkPage = paginate(checks, 1, 2); // hover: Page<HealthCheck>
//       console.log('3.3 checks:', checkPage.items.map((c) => c.service), 'total:', checkPage.total);

// STEP 3.4 — generic types compose: a Result whose value is a Page.
// TODO: function listIncidents(page: number, pageSize: number): Result<Page<Incident>, string> {
//         if (page < 1 || pageSize < 1) return err('page and pageSize must be at least 1');
//         return ok(paginate(incidents, page, pageSize));
//       }
//       const listed = listIncidents(0, 2);
//       console.log('3.4', listed.ok ? listed.value.total : listed.error);

// Delete these two lines when you start: they only keep the linter quiet about unused imports.
void [checks, incidents];
export type { Incident };
