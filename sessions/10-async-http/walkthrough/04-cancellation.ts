/**
 * Session 10 · Code-along 4 — Cancellation: deadlines, cancel buttons, and threading a signal
 *
 * Run it:    npm run lab -- 10 walk 4
 * Check it:  npm run typecheck
 *
 * In mockFetch, inventory-api answers after 800 ms; the others answer at once.
 */
import { isServiceStatus } from '../src/decode.js';
import type { ServiceName, ServiceStatus } from '../src/models.js';
import { mockFetch } from './helpers/fakes.js';

const baseUrl = 'http://status.local';
const slowUrl = `${baseUrl}/services/inventory-api/status`;

/** The name of whatever was thrown, if it has one. */
export function nameOf(error: unknown): string {
  return error instanceof Error ? error.name : typeof error;
}

// STEP 4.1 — A deadline: AbortSignal.timeout(ms). When it fires, fetch rejects with a TimeoutError.
// TODO: try {
//         await mockFetch(slowUrl, { signal: AbortSignal.timeout(200) });
//       } catch (error) {
//         console.log('4.1 deadline:', nameOf(error));
//       }

// STEP 4.2 — The caller cancels: AbortController. abort() makes fetch reject with an AbortError.
// TODO: const controller = new AbortController();
//       setTimeout(() => controller.abort(), 50);
//       try {
//         await mockFetch(slowUrl, { signal: controller.signal });
//       } catch (error) {
//         console.log('4.2 cancelled:', nameOf(error));
//       }

// STEP 4.3 — Combine both with AbortSignal.any, and turn the thrown error into data.
export type FetchFailure =
  | { kind: 'network'; message: string }
  | { kind: 'timeout'; ms: number }
  | { kind: 'aborted' }
  | { kind: 'http'; status: number }
  | { kind: 'parse'; message: string };
export type Result<T, E = Error> =
  { ok: true; value: T } | { ok: false; error: E };

// TODO: function toFailure(error: unknown, timeoutMs: number): FetchFailure {
//         const name = nameOf(error);
//         if (name === 'TimeoutError') return { kind: 'timeout', ms: timeoutMs };
//         if (name === 'AbortError') return { kind: 'aborted' };
//         return { kind: 'network', message: String(error) };
//       }

/** Every layer that does I/O takes an optional signal and passes it on. */
export interface CallOptions {
  signal?: AbortSignal;
}

export async function getStatus(
  name: ServiceName,
  options: CallOptions = {},
): Promise<Result<ServiceStatus, FetchFailure>> {
  // TODO: const timeoutMs = 300;
  //       const deadline = AbortSignal.timeout(timeoutMs);
  //       const signal =
  //         options.signal === undefined
  //           ? deadline
  //           : AbortSignal.any([options.signal, deadline]); // aborts when EITHER aborts
  void options; // delete this line when you use options
  try {
    const response = await mockFetch(`${baseUrl}/services/${name}/status`, {
      // TODO: signal,
    });
    if (!response.ok) {
      return { ok: false, error: { kind: 'http', status: response.status } };
    }
    const body: unknown = await response.json();
    return isServiceStatus(body)
      ? { ok: true, value: body }
      : { ok: false, error: { kind: 'parse', message: 'wrong shape' } };
  } catch (error) {
    // TODO: replace the next line with: return { ok: false, error: toFailure(error, timeoutMs) };
    return { ok: false, error: { kind: 'network', message: String(error) } };
  }
}

// STEP 4.4 — Thread the signal through the layers: sweep → getStatus → fetch.
// TODO: const fleet: readonly ServiceName[] = ['checkout-api', 'inventory-api', 'payments-api'];
//
//       async function sweep(options: CallOptions = {}): Promise<string[]> {
//         const results = await Promise.all(
//           fleet.map((name) => getStatus(name, options)), // pass it on, don't drop it
//         );
//         return results.map((result) => (result.ok ? result.value.state : result.error.kind));
//       }
//
//       console.log('4.4 no cancel:   ', await sweep());
//
//       const operator = new AbortController();
//       setTimeout(() => operator.abort(), 100); // someone presses Ctrl+C after 100 ms
//       console.log('4.4 cancel early:', await sweep({ signal: operator.signal }));

// TRY 4.4 — in sweep, call getStatus(name) without options. Run it: what does "cancel early" print now?

// Keeps lint quiet until you use slowUrl. Delete this line when you are done.
void slowUrl;
