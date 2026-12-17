import type { HealthCheck } from './types.js';

// TODO 1 — CheckResult is a "bag of optionals": every field is optional and `kind` can be any string,
// so nothing stops { kind: 'down', latencyMs: 87 }. Replace it with a discriminated union of four
// variants, each with a literal `kind`, a `service`, and only the fields it needs:
//   ok      → latencyMs
//   slow    → latencyMs, sloMs
//   down    → status
//   timeout → afterMs
// (Code-along 2, step 2.1 has the same shape without `service`.)
export type CheckResult = {
  kind: string;
  service: string;
  latencyMs?: number;
  sloMs?: number;
  status?: number;
  afterMs?: number;
};

/** What on-call should do about a check result. Finished: use it as a model. */
export type AlertAction =
  | { action: 'page'; severity: 'critical'; summary: string }
  | { action: 'ticket'; severity: 'major' | 'minor'; summary: string }
  | { action: 'none' };

// TODO 2 — assertNever should accept only `never`, so that a forgotten case is a compile error.
// Fix the parameter type.
export function assertNever(value: unknown): never {
  throw new Error(`unexpected value: ${JSON.stringify(value)}`);
}

// TODO 3 — turn a raw probe into a CheckResult, checking in this order:
//   status 0           → timeout, afterMs = latencyMs   (status 0 means no response at all)
//   status 500 or more → down, with the status
//   latencyMs > sloMs  → slow, with latencyMs and sloMs (exactly at the SLO is still ok)
//   otherwise          → ok, with latencyMs
export function classify(check: HealthCheck, sloMs: number): CheckResult {
  void sloMs; // delete this line when you use sloMs
  return { kind: 'ok', service: check.service, latencyMs: check.latencyMs };
}

// TODO 4 — decide the alert with a switch on result.kind, ending in `default: return assertNever(result);`
//   down    → page,   critical, '<service> is down (HTTP <status>)'
//   timeout → page,   critical, '<service> timed out after <afterMs> ms'
//   slow    → ticket, 'major' if latencyMs > 2 × sloMs, otherwise 'minor',
//             '<service> is slow: <latencyMs> ms (SLO <sloMs> ms)'
//   ok      → none
export function route(result: CheckResult): AlertAction {
  void result; // delete this line when you use result
  return { action: 'none' };
}

// TODO 7 — a type predicate for data that arrives as unknown (code-along 3, step 3.1).
// true only for a non-null object with service: string, status: number and latencyMs: number.
export function isHealthCheck(value: unknown): value is HealthCheck {
  return typeof value === 'object';
}

// TODO 8 — parse a JSON array, keep the entries that pass isHealthCheck, and count the rest.
//   - store JSON.parse's result in a variable of type unknown
//   - not an array → throw new Error('expected a JSON array of health checks')
//   - use data.filter(isHealthCheck): the result is already typed HealthCheck[]
export function readChecks(json: string): {
  checks: HealthCheck[];
  rejected: number;
} {
  void json; // delete this line when you use json
  return { checks: [], rejected: 0 };
}
