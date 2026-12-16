// Module 07 demo: read an access log, report the SLO per service, print Prometheus metrics.
// Usage: npm run lab -- 07 demo [path/to/access.log]
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseLogLine, type LogEntry } from './log.js';
import { Registry } from './metrics.js';
import { sloReport, type SloReport } from './slo.js';

const file =
  process.argv[2] ??
  fileURLToPath(new URL('../fixtures/access.log', import.meta.url));
const targets = { latencyTargetMs: 300, availabilityTarget: 0.999 };

const entries: LogEntry[] = [];
let skipped = 0;
for (const line of (await readFile(file, 'utf8')).split('\n')) {
  if (line.trim() === '') continue;
  const entry = parseLogLine(line);
  if (entry) entries.push(entry);
  else skipped += 1;
}

function describe(name: string, r: SloReport): string {
  const availability = `${(r.availability * 100).toFixed(3)}%`;
  const p95 = r.p95Ms === null ? 'n/a' : `${r.p95Ms}ms`;
  const verdict = r.met
    ? 'SLO met'
    : `SLO MISSED (${[
        !r.availabilityMet && 'availability',
        !r.latencyMet && 'latency',
      ]
        .filter(Boolean)
        .join(' + ')})`;
  return `${name.padEnd(14)} total=${String(r.total).padEnd(3)} errors=${r.errors} availability=${availability} p95=${p95.padEnd(6)} ${verdict}`;
}

console.log(
  `Read ${entries.length} entries from ${file} (${skipped} malformed lines skipped)`,
);
console.log(
  `Targets: availability >= ${targets.availabilityTarget * 100}%, p95 < ${targets.latencyTargetMs}ms\n`,
);
const services = [...new Set(entries.map((e) => e.service))].sort();
for (const service of services) {
  const own = entries.filter((e) => e.service === service);
  console.log(describe(service, sloReport(own, targets)));
}
console.log(describe('fleet', sloReport(entries, targets)));

const registry = new Registry();
const requests = registry.counter(
  'http_requests_total',
  'HTTP requests by service and status code.',
);
const duration = registry.histogram(
  'http_request_duration_ms',
  'Request duration in milliseconds.',
  [50, 100, 300, 1000],
);
for (const e of entries) {
  requests.inc({ service: e.service, code: String(e.status) });
  duration.observe(e.durationMs);
}
console.log('\n' + registry.render().trimEnd());
