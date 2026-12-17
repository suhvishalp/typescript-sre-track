// A metrics module for code-along 4. It defines its own type and has never heard of HealthCheck.

/** One latency measurement, as the metrics pipeline sees it. */
export interface LatencySample {
  service: string;
  latencyMs: number;
}

/** True when a sample is over the latency SLO (300 ms unless you say otherwise). */
export function isSlow(sample: LatencySample, sloMs = 300): boolean {
  return sample.latencyMs > sloMs;
}
