/** One probe of a service's health endpoint. */
export interface HealthCheck {
  service: string;
  /** HTTP status code. 0 means the probe got no response at all. */
  status: number;
  latencyMs: number;
}

export type Verdict = 'ok' | 'slow' | 'down';

/** down: no response or a 5xx. slow: answered, but slower than the SLO. ok: otherwise. */
export function verdict(check: HealthCheck, sloMs: number): Verdict {
  if (check.status === 0 || check.status >= 500) return 'down';
  return check.latencyMs > sloMs ? 'slow' : 'ok';
}

/** One aligned line of the report, for example `checkout-api   200   123 ms  OK`. */
export function formatRow(check: HealthCheck, result: Verdict): string {
  const name = check.service.padEnd(14);
  const status = String(check.status).padStart(3);
  const latency = String(check.latencyMs).padStart(5);
  return `${name} ${status} ${latency} ms  ${result.toUpperCase()}`;
}
