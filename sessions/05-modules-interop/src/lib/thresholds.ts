// Latency SLO checks.
import { parseDuration } from './duration.js';
import type { ServiceLatency, ServiceName } from './types.js';

/** p95 latency (nearest-rank method). Returns 0 for no samples. Never changes the caller's array. */
export function p95(samples: readonly number[]): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1] ?? 0;
}

/** Names of the services whose p95 is over the limit. The limit is a duration such as '300ms'. */
export function breaches(
  services: readonly ServiceLatency[],
  limit: string,
): ServiceName[] {
  const limitMs = parseDuration(limit);
  if (limitMs === undefined) throw new Error(`not a duration: ${limit}`);
  return services
    .filter((service) => p95(service.samples) > limitMs)
    .map((service) => service.name);
}
