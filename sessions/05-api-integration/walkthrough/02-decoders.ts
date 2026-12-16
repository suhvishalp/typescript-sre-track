/**
 * Module 05 · Code-along 2 — JSON is unknown: hand-written decoders
 *
 * Run it:    npm run lab -- 05 walk 2
 * Check it:  npm run typecheck
 *
 * TRY lines are experiments: uncomment one, observe, then comment it out again.
 */

const raw =
  '{"status":"degraded","version":"2.0.1","checks":{"db":"ok","cache":"down"}}';

// STEP 2.1 — JSON.parse returns any. Store the result as unknown so the checker makes you prove it.
// TODO: `const parsed: unknown = JSON.parse(raw)`. Log '2.1', typeof parsed.

// TRY 2.1 — uncomment: what may you do with an unknown value?
// console.log(parsed.status);

// STEP 2.2 — One reusable guard: "a plain object whose keys we may read".
// TODO: `function isRecord(value: unknown): value is Record<string, unknown>` that returns
//       typeof value === 'object' && value !== null && !Array.isArray(value).
//       Log '2.2', isRecord(parsed), isRecord(null), isRecord(['ok']).

// STEP 2.3 — Decode a string into a literal union.
// TODO: `type HealthStatus = 'ok' | 'degraded' | 'down'` and
//       `const healthStatuses: readonly string[] = ['ok', 'degraded', 'down']`.
//       `function isHealthStatus(value: unknown): value is HealthStatus` —
//       a string AND included in healthStatuses.
//       Log '2.3', isHealthStatus('down'), isHealthStatus('DOWN'), isHealthStatus(503).

// TRY 2.3 — uncomment: a typo in a literal union.
// const typo: HealthStatus = 'fine';

// STEP 2.4 — Compose small guards into a decoder for the whole body.
// TODO: `type Health = { status: HealthStatus; version: string; checks: Record<string, HealthStatus> }`.
//       `function isHealth(value: unknown): value is Health` — isRecord(value), status is a
//       HealthStatus, version is a string, checks is a record, and
//       Object.values(value.checks).every(isHealthStatus).

// STEP 2.5 — Use it at the boundary. Inside the if, body is Health.
// TODO: `const samples: unknown[] = [parsed, JSON.parse(...), JSON.parse(...), JSON.parse('null')]` with
//       '{"status":"fine","version":"1.0.0","checks":{}}' and '{"status":"ok","version":142,"checks":{}}'.
//       Loop `for (const body of samples)`. If isHealth(body): compute the failing check names
//       (Object.keys(body.checks).filter((name) => body.checks[name] !== 'ok')) and log
//       '2.5', body.status, `v${body.version}`, 'failing:', failing.
//       Else log '2.5 rejected:', JSON.stringify(body).

// TRY 2.5 — outside the guard the value is still unknown. Which error?
// console.log(samples[0].version);

export { raw };
