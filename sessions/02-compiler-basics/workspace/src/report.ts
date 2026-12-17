// Turn a summary into report lines. This file is finished.
import type { Thresholds } from './config.js';
import type { Summary } from './summary.js';

export function formatReport(
  summary: Summary,
  thresholds: Thresholds,
): string[] {
  const lines = [
    `requests ${summary.total}, errors ${summary.errors}, p95 ${summary.p95Ms} ms`,
  ];
  if (summary.slowest !== null) {
    const [service, latencyMs] = summary.slowest;
    lines.push(`slowest: ${service} ${latencyMs} ms`);
  }
  for (const [service, count] of summary.perService) {
    lines.push(`  ${service.padEnd(14)} ${count}`);
  }
  const errorRate = summary.total === 0 ? 0 : summary.errors / summary.total;
  const p95Ok = summary.p95Ms <= thresholds.p95Ms;
  const errorsOk = errorRate <= thresholds.maxErrorRate;
  lines.push(
    `p95 ${summary.p95Ms} ms (limit ${thresholds.p95Ms}): ${p95Ok ? 'OK' : 'BREACH'}`,
    `error rate ${(errorRate * 100).toFixed(1)}% (limit ${(thresholds.maxErrorRate * 100).toFixed(1)}%): ${errorsOk ? 'OK' : 'BREACH'}`,
  );
  return lines;
}
