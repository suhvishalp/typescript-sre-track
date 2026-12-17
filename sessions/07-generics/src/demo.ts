/**
 * Session 07 · Lab 6 demo — one generic repository, two kinds of record.
 *
 * Run it:  npm run lab -- 07 demo
 */
import {
  whereEquals,
  type Page,
  type RepoError,
  type Result,
} from './contracts.js';
import { InMemoryRepository } from './in-memory-repository.js';

type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
type Severity = 'critical' | 'major' | 'minor';
type IncidentStatus = 'open' | 'acknowledged' | 'mitigated' | 'resolved';

interface Incident {
  readonly id: string;
  service: ServiceName;
  title: string;
  severity: Severity;
  status: IncidentStatus;
  openedAt: string;
}

interface Runbook {
  readonly id: string;
  service: ServiceName;
  title: string;
  minutes: number;
}

const incidents = new InMemoryRepository<Incident>([
  {
    id: 'INC-1001',
    service: 'checkout-api',
    title: 'Checkout p95 above 300 ms',
    severity: 'major',
    status: 'open',
    openedAt: '2026-12-16T09:00:00.000Z',
  },
  {
    id: 'INC-1002',
    service: 'payments-api',
    title: 'Card authorisations failing',
    severity: 'critical',
    status: 'open',
    openedAt: '2026-12-16T09:12:00.000Z',
  },
  {
    id: 'INC-1003',
    service: 'inventory-api',
    title: 'Stock sync lagging',
    severity: 'minor',
    status: 'mitigated',
    openedAt: '2026-12-16T08:40:00.000Z',
  },
  {
    id: 'INC-1004',
    service: 'checkout-api',
    title: 'Checkout 5xx spike',
    severity: 'critical',
    status: 'resolved',
    openedAt: '2026-12-16T07:55:00.000Z',
  },
  {
    id: 'INC-1005',
    service: 'payments-api',
    title: 'Refund queue backing up',
    severity: 'major',
    status: 'open',
    openedAt: '2026-12-16T09:20:00.000Z',
  },
]);

const runbooks = new InMemoryRepository<Runbook>([
  {
    id: 'RB-checkout-latency',
    service: 'checkout-api',
    title: 'Shed load from checkout',
    minutes: 15,
  },
  {
    id: 'RB-payments-failover',
    service: 'payments-api',
    title: 'Fail over the card gateway',
    minutes: 5,
  },
  {
    id: 'RB-inventory-resync',
    service: 'inventory-api',
    title: 'Resync stock from the warehouse',
    minutes: 30,
  },
]);

/** Print one page of any kind of item: the caller says how to show one item. */
function printPage<T>(
  label: string,
  result: Result<Page<T>, RepoError>,
  show: (item: T) => string,
): void {
  if (!result.ok) {
    console.log(
      `${label}: error (${result.error.kind}) ${result.error.message}`,
    );
    return;
  }
  const { items, page, pageSize, total, hasNext } = result.value;
  console.log(
    `${label}: page ${page} (size ${pageSize}) of ${total} item(s), hasNext=${hasNext}`,
  );
  for (const item of items) console.log(`  ${show(item)}`);
}

const showIncident = (i: Incident): string =>
  `${i.id}  ${i.severity.padEnd(8)}  ${i.service.padEnd(13)}  ${i.title}`;

printPage(
  'open incidents by severity',
  incidents.list({
    filter: whereEquals('status', 'open'),
    sortBy: 'severity',
    pageSize: 2,
  }),
  showIncident,
);
printPage(
  'open incidents, page 2',
  incidents.list({
    filter: whereEquals('status', 'open'),
    sortBy: 'severity',
    pageSize: 2,
    page: 2,
  }),
  showIncident,
);
printPage('bad query', incidents.list({ pageSize: 500 }), showIncident);

const missing = incidents.get('INC-9999');
console.log(
  'get INC-9999:',
  missing.ok
    ? missing.value.title
    : `${missing.error.kind}: ${missing.error.message}`,
);

printPage(
  'runbooks, quickest first',
  runbooks.list({ sortBy: 'minutes' }),
  (r) => `${String(r.minutes).padStart(2)} min  ${r.id}`,
);
