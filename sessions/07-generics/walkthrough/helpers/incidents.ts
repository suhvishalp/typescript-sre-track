// Sample data for the Session 07 code-alongs. You don't edit this file.

export type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
export type Severity = 'critical' | 'major' | 'minor';
export type IncidentStatus = 'open' | 'acknowledged' | 'mitigated' | 'resolved';

/** An incident in the on-call tracker. */
export interface Incident {
  readonly id: string;
  service: ServiceName;
  title: string;
  severity: Severity;
  status: IncidentStatus;
  openedAt: string;
  updatedAt: string;
  assignee?: string;
  readonly tags: readonly string[];
}

/** One health-check result. status 0 means "no response". */
export interface HealthCheck {
  service: string;
  status: number;
  latencyMs: number;
}

export const incidents: readonly Incident[] = [
  {
    id: 'INC-1001',
    service: 'checkout-api',
    title: 'Checkout p95 above 300 ms',
    severity: 'major',
    status: 'acknowledged',
    openedAt: '2026-12-16T09:00:00.000Z',
    updatedAt: '2026-12-16T09:05:00.000Z',
    assignee: 'asha',
    tags: ['latency'],
  },
  {
    id: 'INC-1002',
    service: 'payments-api',
    title: 'Card authorisations failing',
    severity: 'critical',
    status: 'open',
    openedAt: '2026-12-16T09:12:00.000Z',
    updatedAt: '2026-12-16T09:12:00.000Z',
    tags: ['errors', 'customer-impact'],
  },
  {
    id: 'INC-1003',
    service: 'inventory-api',
    title: 'Stock sync lagging',
    severity: 'minor',
    status: 'mitigated',
    openedAt: '2026-12-16T08:40:00.000Z',
    updatedAt: '2026-12-16T09:30:00.000Z',
    assignee: 'ben',
    tags: [],
  },
  {
    id: 'INC-1004',
    service: 'checkout-api',
    title: 'Checkout 5xx spike',
    severity: 'critical',
    status: 'resolved',
    openedAt: '2026-12-16T07:55:00.000Z',
    updatedAt: '2026-12-16T08:20:00.000Z',
    assignee: 'asha',
    tags: ['errors'],
  },
  {
    id: 'INC-1005',
    service: 'payments-api',
    title: 'Refund queue backing up',
    severity: 'major',
    status: 'open',
    openedAt: '2026-12-16T09:20:00.000Z',
    updatedAt: '2026-12-16T09:20:00.000Z',
    tags: ['queue'],
  },
];

export const checks: readonly HealthCheck[] = [
  { service: 'checkout-api', status: 200, latencyMs: 123 },
  { service: 'inventory-api', status: 200, latencyMs: 412 },
  { service: 'payments-api', status: 503, latencyMs: 87 },
];
