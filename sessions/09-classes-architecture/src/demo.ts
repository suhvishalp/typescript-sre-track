// The "composition root": the one place that chooses concrete classes and wires them together.
// Run it: npm run lab -- 09 demo
import {
  type Clock,
  ConsoleNotifier,
  type Incident,
  IncidentService,
  InMemoryIncidentRepository,
  type Result,
  type WorkflowError,
} from './index.js';

// A real deployment passes `new SystemClock()`. The demo uses a fixed time so its output never changes.
const clock: Clock = { now: () => new Date('2026-12-17T09:05:00.000Z') };
const service = new IncidentService(
  new InMemoryIncidentRepository(),
  clock,
  new ConsoleNotifier(),
);

function show(label: string, result: Result<Incident, WorkflowError>): void {
  if (result.ok) {
    const { id, status, assignee = '-', updatedAt } = result.value;
    console.log(label.padEnd(20), 'ok   ', id, status, assignee, updatedAt);
  } else if (result.error.kind === 'not-found') {
    console.log(label.padEnd(20), 'error', result.error.id, 'not found');
  } else {
    const { id, from, to } = result.error;
    console.log(label.padEnd(20), 'error', id, `can't go ${from} -> ${to}`);
  }
}

const checkout = service.open({
  service: 'checkout-api',
  title: 'Checkout 5xx above SLO',
  severity: 'critical',
});
const stock = service.open({
  service: 'inventory-api',
  title: 'Stock sync lagging',
  severity: 'minor',
  tags: ['sync'],
});
console.log(
  'opened'.padEnd(20),
  checkout.id,
  stock.id,
  '(only the critical one paged)',
);

show('acknowledge', service.acknowledge(checkout.id, 'priya'));
show('acknowledge again', service.acknowledge(checkout.id, 'sam'));
show('resolve', service.resolve(checkout.id));
show('resolve again', service.resolve(checkout.id));
show('acknowledge unknown', service.acknowledge('INC-9999', 'priya'));
