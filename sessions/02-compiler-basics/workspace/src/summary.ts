// Summarise parsed log entries: totals, errors, p95 latency, the slowest request.
import type { LogEntry } from './log-line.js';

/** The slowest request as a pair: [service, latencyMs]. In a tuple, position matters. */
export type Slowest = [service: string, latencyMs: number];

export interface Summary {
  total: number;
  /** Responses with a 5xx status. */
  errors: number;
  p95Ms: number;
  slowest: Slowest | null;
  /** Requests per service. */
  perService: Map<string, number>;
}

/** The p-th percentile (nearest-rank method). 0 for an empty list. */
export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[rank - 1];
}

export function summarize(entries: LogEntry[]): Summary {
  const latencies: number[] = entries.map((entry) => entry.latencyMs);
  const perService = new Map<string, number>();
  let slowest: Slowest | null = null;
  let errors = 0;
  for (const entry of entries) {
    perService.set(entry.service, (perService.get(entry.service) ?? 0) + 1);
    if (entry.status >= 500) errors++;
    if (slowest === null || entry.latencyMs > slowest[1]) {
      slowest = [entry.service, entry.latencyMs];
    }
  }
  return {
    total: entries.length,
    errors,
    p95Ms: percentile(latencies, 95),
    slowest,
    perService,
  };
}
