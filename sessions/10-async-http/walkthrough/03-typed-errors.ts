/**
 * Session 10 · Code-along 3 — Typed error results instead of throwing
 *
 * Run it:    npm run lab -- 10 walk 3
 * Check it:  npm run typecheck
 */
import { isServiceStatus } from '../src/decode.js';
import type { ServiceName, ServiceStatus } from '../src/models.js';
import {
  gatewayFetch,
  maintenanceFetch,
  mockFetch,
  offlineFetch,
} from './helpers/fakes.js';

const baseUrl = 'http://status.local';

// Four "servers", all with the same type as the real fetch.
const servers: [label: string, fetcher: typeof fetch][] = [
  ['healthy', mockFetch],
  ['offline', offlineFetch],
  ['gateway', gatewayFetch],
  ['maint', maintenanceFetch],
];

// STEP 3.1 — The throwing version. The signature says Promise<ServiceStatus> and hides every failure;
//            the caller's catch gets `unknown` and can't tell them apart without parsing messages.
async function getStatusOrThrow(
  fetcher: typeof fetch,
  name: ServiceName,
): Promise<ServiceStatus> {
  const response = await fetcher(`${baseUrl}/services/${name}/status`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body: unknown = await response.json();
  if (!isServiceStatus(body)) throw new Error('wrong shape');
  return body;
}

for (const [label, fetcher] of servers) {
  try {
    const status = await getStatusOrThrow(fetcher, 'checkout-api');
    console.log('3.1', label.padEnd(8), status.state);
  } catch (error) {
    // error: unknown
    console.log('3.1', label.padEnd(8), 'threw', String(error));
  }
}

// STEP 3.2 — Failures as data: a discriminated union on `kind`, wrapped in Result<T, E> (Session 07).
// TODO: type FetchFailure =
//         | { kind: 'network'; message: string }
//         | { kind: 'http'; status: number }
//         | { kind: 'parse'; message: string };
//
//       type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };
//
//       async function getStatus(
//         fetcher: typeof fetch,
//         name: ServiceName,
//       ): Promise<Result<ServiceStatus, FetchFailure>> {
//         let response: Response;
//         try {
//           response = await fetcher(`${baseUrl}/services/${name}/status`);
//         } catch (error) {
//           const message = error instanceof Error ? error.message : String(error);
//           return { ok: false, error: { kind: 'network', message } };
//         }
//         if (!response.ok) {
//           return { ok: false, error: { kind: 'http', status: response.status } };
//         }
//         let body: unknown;
//         try {
//           body = await response.json();
//         } catch {
//           return { ok: false, error: { kind: 'parse', message: 'not JSON' } };
//         }
//         if (!isServiceStatus(body)) {
//           return { ok: false, error: { kind: 'parse', message: 'wrong shape' } };
//         }
//         return { ok: true, value: body };
//       }

// STEP 3.3 — The caller narrows: first on `ok`, then on `error.kind`. Each branch sees only its fields.
// TODO: function describe(failure: FetchFailure): string {
//         switch (failure.kind) {
//           case 'network':
//             return `no response (${failure.message})`;
//           case 'http':
//             return `HTTP ${failure.status}`;
//           case 'parse':
//             return `bad body (${failure.message})`;
//           default: {
//             const unreachable: never = failure;
//             return unreachable;
//           }
//         }
//       }
//
//       for (const [label, fetcher] of servers) {
//         const result = await getStatus(fetcher, 'checkout-api');
//         // TRY 3.3a — use the value before checking ok.
//         // console.log(result.value.state);
//         console.log('3.3', label.padEnd(8), result.ok ? result.value.state : describe(result.error));
//       }

// TRY 3.3b — add `| { kind: 'timeout'; ms: number }` to FetchFailure. Which line breaks, and why is that good?
