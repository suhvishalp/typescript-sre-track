/**
 * Session 08 · Lab 7 demo — run it with: npm run lab -- 08 demo
 *
 * Wires the lab together: an incident goes from opened to resolved, and every change is an event.
 */
import { createEmitter, type IncidentEvents } from './events.js';
import {
  applyUpdate,
  countOpenByService,
  createIncident,
  services,
  sloTargetsMs,
  summarize,
} from './incident.js';

const bus = createEmitter<IncidentEvents>();

bus.on('incident.opened', (incident) => {
  console.log('opened   ', incident.id, incident.service, incident.severity);
});
bus.on('incident.updated', ({ id, patch }) => {
  console.log('updated  ', id, JSON.stringify(patch));
});
bus.on('incident.resolved', (summary) => {
  console.log('resolved ', JSON.stringify(summary));
});
bus.on('check.payments-api.down', (check) => {
  console.log('check    ', check.service, 'returned', check.status);
});

bus.emit('check.payments-api.down', {
  service: 'payments-api',
  status: 503,
  latencyMs: 87,
});

let incident = createIncident(
  { service: 'payments-api', title: 'Card authorisations failing' },
  'INC-1001',
  '2026-12-16T09:00:00.000Z',
);
bus.emit('incident.opened', incident);

const patch = { status: 'acknowledged', assignee: 'sam' } as const;
incident = applyUpdate(incident, patch, '2026-12-16T09:04:00.000Z');
bus.emit('incident.updated', { id: incident.id, patch });

const other = createIncident(
  {
    service: 'checkout-api',
    title: 'p95 latency over 300 ms',
    severity: 'minor',
  },
  'INC-1002',
  '2026-12-16T09:10:00.000Z',
);

console.log('open now ', JSON.stringify(countOpenByService([incident, other])));

incident = applyUpdate(
  incident,
  { status: 'resolved' },
  '2026-12-16T09:30:00.000Z',
);
bus.emit('incident.resolved', summarize(incident));

console.log('open now ', JSON.stringify(countOpenByService([incident, other])));
for (const service of services) {
  console.log('slo      ', service.padEnd(14), sloTargetsMs[service], 'ms');
}
