// TODO 3: convert this file to TypeScript (thresholds.ts). Use `import type` for the types from
// types.ts. Neither function should be able to change the arrays it is given: say so in the types.
// The checker will then find a real bug in this file. Fix it without changing any result.

// Latency SLO checks.
import { parseDuration } from './duration.js';

/** p95 latency (nearest-rank method). Returns 0 for no samples. */
export function p95(samples) {
  if (samples.length === 0) return 0;
  const sorted = samples.sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1];
}

/**
 * Names of the services whose p95 is over the limit.
 *   services  [{ name: 'checkout-api', samples: [123, 412, ...] }, ...]
 *   limit     a duration such as '300ms'
 */
export function breaches(services, limit) {
  const limitMs = parseDuration(limit);
  if (limitMs === undefined) throw new Error(`not a duration: ${limit}`);
  return services
    .filter((service) => p95(service.samples) > limitMs)
    .map((service) => service.name);
}
