/**
 * Session 10 · Code-along 2 — Typed fetch: request model in, response contract out
 *
 * Run it:    npm run lab -- 10 walk 2
 * Check it:  npm run typecheck
 *
 * No network: mockFetch answers like the real status API, and has the type `typeof fetch`.
 */
import type {
  IncidentList,
  IncidentStatus,
  ServiceName,
} from '../src/models.js';
import { mockFetch } from './helpers/fakes.js';

const baseUrl = 'http://status.local';

// STEP 2.1 — A request model: the query string as a type. Only known keys, only allowed values.
export interface IncidentQuery {
  service?: ServiceName;
  status?: IncidentStatus;
  limit?: number;
}

// TODO: function incidentsUrl(query: IncidentQuery): URL {
//         const url = new URL('/incidents', baseUrl);
//         const params = url.searchParams;
//         if (query.service !== undefined) params.set('service', query.service);
//         if (query.status !== undefined) params.set('status', query.status);
//         if (query.limit !== undefined) params.set('limit', String(query.limit));
//         return url;
//       }
//       console.log('2.1', incidentsUrl({ status: 'open', limit: 2 }).href);

// TRY 2.1a — a key the API doesn't have.
// incidentsUrl({ state: 'open' });
// TRY 2.1b — a value the API doesn't accept.
// incidentsUrl({ status: 'closed' });

// STEP 2.2 — fetch RESOLVES for every HTTP status. A 503 is not an exception: check `ok` yourself.
// TODO: const down = await mockFetch(`${baseUrl}/services/payments-api/status`);
//       console.log('2.2', down.status, down.ok); // hover `down`: Response

// STEP 2.3 — response.json() returns Promise<any>, and `any` switches the checker off.
// TODO: const loose = await (await mockFetch(incidentsUrl({}))).json(); // hover: any
//       console.log('2.3 any lets a typo through:', loose.itms); // compiles, prints undefined
//
//       const body: unknown = await (await mockFetch(incidentsUrl({}))).json();
//       console.log('2.3 unknown makes you check first:', typeof body);

// TRY 2.3 — with unknown, the typo (and even the correct name) is an error until you narrow.
// console.log(body.items);

// STEP 2.4 — A response contract: check `ok`, read the body as unknown, narrow it to the type.
//            This check is minimal on purpose; Session 11 validates every field.
export function isIncidentList(value: unknown): value is IncidentList {
  return (
    typeof value === 'object' &&
    value !== null &&
    'items' in value &&
    Array.isArray(value.items) &&
    'total' in value &&
    typeof value.total === 'number'
  );
}

// TODO: async function listIncidents(query: IncidentQuery): Promise<IncidentList> {
//         const response = await mockFetch(incidentsUrl(query));
//         if (!response.ok) throw new Error(`HTTP ${response.status}`);
//         const json: unknown = await response.json();
//         if (!isIncidentList(json)) throw new Error('unexpected response body');
//         return json; // narrowed: IncidentList
//       }
//
//       const open = await listIncidents({ status: 'open' });
//       console.log('2.4', open.total, open.items.map((incident) => `${incident.id} ${incident.service}`));

// Keeps lint quiet until you use these. Delete this line when you are done.
void [baseUrl, mockFetch];
