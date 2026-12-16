/**
 * Module 06 · Code-along 1 — Classify failures, put a timeout on everything
 *
 * Run it:    npm run lab -- 06 walk 1
 * Check it:  npm run typecheck
 *
 * TRY lines are experiments: change or uncomment, observe, then undo.
 */

// STEP 1.1 — Model what can happen to a call as a discriminated union. (Given: read and hover.)
type Outcome =
  | { kind: 'http'; status: number }
  | { kind: 'network'; code: string }
  | { kind: 'timeout'; afterMs: number };
type Decision = 'retry' | 'fail';

const outcomes: Outcome[] = [
  { kind: 'http', status: 400 },
  { kind: 'http', status: 401 },
  { kind: 'http', status: 404 },
  { kind: 'http', status: 429 },
  { kind: 'http', status: 500 },
  { kind: 'http', status: 501 },
  { kind: 'http', status: 503 },
  { kind: 'network', code: 'ECONNRESET' },
  { kind: 'network', code: 'ENOTFOUND' },
  { kind: 'timeout', afterMs: 2_000 },
];

// STEP 1.2 — Decide once, in one place: is this failure worth another attempt?
// TODO: `const transientCodes = ['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'EAI_AGAIN']`.
//       `function classify(outcome: Outcome): Decision` with a switch on outcome.kind:
//         'http'    -> 408 and 429 retry; 5xx retry except 501; everything else fail
//         'network' -> retry if the code is in transientCodes, else fail
//         'timeout' -> retry
//         default   -> `const unreachable: never = outcome; return unreachable;`
//       Loop over outcomes. Compute `detail` (status, code, or `${afterMs}ms`) and log
//       '1.2', outcome.kind.padEnd(8), String(detail).padEnd(11), classify(outcome).

// TRY 1.2 — add `| { kind: 'tls'; reason: string }` to Outcome. Which line complains, and why?

// STEP 1.3 — Timeouts on everything. A slow dependency that honours an AbortSignal.
// TODO: `function slowDependency(ms: number, signal: AbortSignal): Promise<string>` that returns
//       a new Promise: setTimeout resolves `answered after ${ms} ms`; on the signal's 'abort'
//       event ({ once: true }) clear the timer and reject with signal.reason.
//       For ms of [20, 300]: try to log '1.3', await slowDependency(ms, AbortSignal.timeout(100)).
//       In the catch log '1.3 gave up:', the error's name, String(error).

// STEP 1.4 — Combine signals: give up on timeout OR on shutdown, whichever comes first.
// TODO: `const shutdown = new AbortController()`.
//       `const signal = AbortSignal.any([shutdown.signal, AbortSignal.timeout(1_000)])`.
//       After 30 ms (setTimeout) call shutdown.abort(new Error('SIGTERM received')).
//       try await slowDependency(500, signal); in the catch log '1.4 gave up:', String(error).

export type { Decision };
export { outcomes };
