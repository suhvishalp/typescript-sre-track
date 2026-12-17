/**
 * Session 04 · Lab 4 demo — classify and route health checks, then walk an incident through its lifecycle.
 *
 * Run it:  npm run lab -- 04 demo
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { classify, readChecks, route } from './checks.js';
import { transition, type IncidentEvent } from './incident.js';
import type { Incident } from './types.js';

const SLO_MS = 300;

// Part 1 — checks from a monitoring export (two entries are malformed).
const json = readFileSync(
  path.join(import.meta.dirname, '..', 'fixtures', 'checks.json'),
  'utf8',
);
const { checks, rejected } = readChecks(json);
console.log(`checks: ${checks.length} valid, ${rejected} rejected`);

for (const check of checks) {
  const result = classify(check, SLO_MS);
  const action = route(result);
  const line = `${check.service.padEnd(14)} ${result.kind.padEnd(8)} ${action.action}`;
  if (action.action === 'none') {
    console.log(line);
  } else {
    // narrowed: only 'page' and 'ticket' actions have a severity and a summary
    console.log(`${line.padEnd(31)} ${action.severity}: ${action.summary}`);
  }
}

// Part 2 — an incident's lifecycle, including one event that is refused.
let incident: Incident = {
  id: 'INC-1001',
  service: 'payments-api',
  title: 'payments-api returning 503',
  severity: 'critical',
  status: 'open',
  openedAt: '2026-12-16T09:00:00.000Z',
  updatedAt: '2026-12-16T09:00:00.000Z',
  tags: ['payments'],
};

const events: IncidentEvent[] = [
  { type: 'mitigate', at: '2026-12-16T09:01:00.000Z' },
  { type: 'acknowledge', assignee: 'alice', at: '2026-12-16T09:02:00.000Z' },
  { type: 'mitigate', at: '2026-12-16T09:10:00.000Z' },
  {
    type: 'resolve',
    resolution: 'rolled back release 2026.12.16-1',
    at: '2026-12-16T09:30:00.000Z',
  },
];

console.log(`\n${incident.id} starts ${incident.status}`);
for (const event of events) {
  const result = transition(incident, event);
  if (result.ok) {
    incident = result.incident;
    console.log(
      `${event.type.padEnd(11)} -> ${incident.status.padEnd(12)} assignee: ${incident.assignee ?? '(none)'}`,
    );
  } else {
    console.log(`${event.type.padEnd(11)} REFUSED: ${result.error}`);
  }
}
console.log(`resolution: ${incident.resolution ?? '(none)'}`);
