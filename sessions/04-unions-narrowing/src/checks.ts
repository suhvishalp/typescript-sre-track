import type { HealthCheck } from './types.js';

// TODO 1 (done) — one variant per outcome, each with a literal `kind` and only the fields it needs.
export type CheckResult =
  | { kind: 'ok'; service: string; latencyMs: number }
  | { kind: 'slow'; service: string; latencyMs: number; sloMs: number }
  | { kind: 'down'; service: string; status: number }
  | { kind: 'timeout'; service: string; afterMs: number };

/** What on-call should do about a check result. Finished: use it as a model. */
export type AlertAction =
  | { action: 'page'; severity: 'critical'; summary: string }
  | { action: 'ticket'; severity: 'major' | 'minor'; summary: string }
  | { action: 'none' };

// TODO 2 (done) — accepts only `never`, so a forgotten case is a compile error.
export function assertNever(value: never): never {
  throw new Error(`unexpected value: ${JSON.stringify(value)}`);
}

// TODO 3 (done) — turn a raw probe into a CheckResult.
export function classify(check: HealthCheck, sloMs: number): CheckResult {
  const { service, status, latencyMs } = check;
  if (status === 0) return { kind: 'timeout', service, afterMs: latencyMs };
  if (status >= 500) return { kind: 'down', service, status };
  if (latencyMs > sloMs) return { kind: 'slow', service, latencyMs, sloMs };
  return { kind: 'ok', service, latencyMs };
}

// TODO 4 (done) — decide the alert. The switch must be exhaustive.
export function route(result: CheckResult): AlertAction {
  switch (result.kind) {
    case 'down':
      return {
        action: 'page',
        severity: 'critical',
        summary: `${result.service} is down (HTTP ${result.status})`,
      };
    case 'timeout':
      return {
        action: 'page',
        severity: 'critical',
        summary: `${result.service} timed out after ${result.afterMs} ms`,
      };
    case 'slow':
      return {
        action: 'ticket',
        severity: result.latencyMs > 2 * result.sloMs ? 'major' : 'minor',
        summary: `${result.service} is slow: ${result.latencyMs} ms (SLO ${result.sloMs} ms)`,
      };
    case 'ok':
      return { action: 'none' };
    default:
      return assertNever(result);
  }
}

// TODO 7 (done) — a type predicate for data that arrives as unknown.
export function isHealthCheck(value: unknown): value is HealthCheck {
  if (typeof value !== 'object' || value === null) return false;
  return (
    'service' in value &&
    typeof value.service === 'string' &&
    'status' in value &&
    typeof value.status === 'number' &&
    'latencyMs' in value &&
    typeof value.latencyMs === 'number'
  );
}

// TODO 8 (done) — parse a JSON array, keep the valid health checks, count the rest.
export function readChecks(json: string): {
  checks: HealthCheck[];
  rejected: number;
} {
  const data: unknown = JSON.parse(json);
  if (!Array.isArray(data)) {
    throw new Error('expected a JSON array of health checks');
  }
  const checks = data.filter(isHealthCheck);
  return { checks, rejected: data.length - checks.length };
}
