import type { LogEntry } from './log.js';

export interface SloTargets {
  /** p95 must be strictly below this, e.g. 300. */
  readonly latencyTargetMs: number;
  /** Fraction of non-5xx requests required, e.g. 0.999. */
  readonly availabilityTarget: number;
}

export interface SloReport {
  readonly total: number;
  /** Requests with status >= 500. A 4xx is the client's fault and counts as available. */
  readonly errors: number;
  readonly errorRate: number;
  readonly availability: number;
  /** Nearest-rank p95 of durationMs; null when there are no requests. */
  readonly p95Ms: number | null;
  readonly latencyMet: boolean;
  readonly availabilityMet: boolean;
  readonly met: boolean;
}

/**
 * Nearest-rank percentile: sort ascending and take the value at 1-based rank
 * ceil(p × n / 100). It always returns a value that was really observed (no
 * interpolation). Returns null for an empty list. p must be in (0, 100].
 */
export function percentile(
  values: readonly number[],
  p: number,
): number | null {
  // TODO: throw a RangeError when p is outside (0, 100].
  // TODO: sort a COPY ascending (numeric compare!), compute the rank, return that value.
  return values.length > 0 && p > 0 ? (values[0] ?? null) : null;
}

export function sloReport(
  entries: readonly LogEntry[],
  targets: SloTargets,
): SloReport {
  // TODO: count 5xx as errors, compute errorRate and availability (empty window: 0 and 1).
  // TODO: p95 of durationMs with percentile(); latency is met when p95 < latencyTargetMs.
  // TODO: availability is met when availability >= availabilityTarget; met = both.
  return {
    total: entries.length,
    errors: 0,
    errorRate: 0,
    availability: 1,
    p95Ms: null,
    latencyMet: targets.latencyTargetMs > 0,
    availabilityMet: true,
    met: true,
  };
}
