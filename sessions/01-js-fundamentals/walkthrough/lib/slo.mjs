/**
 * Helper module for code-along 3. Nothing to type here: you import from it.
 */

export const SLO = { availability: 0.999, p95LatencyMs: 300 };

export function statusClass(status) {
  return `${Math.floor(status / 100)}xx`;
}

export default function isLatencyBreach(p95Ms) {
  return p95Ms >= SLO.p95LatencyMs;
}
