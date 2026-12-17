import { describe, expect, test } from 'vitest';
import { typeErrors } from '../../tools/type-check.js';
import { createEmitter, type IncidentEvents } from './src/events.js';
import {
  applyUpdate,
  countOpenByService,
  createIncident,
  summarize,
  type Incident,
} from './src/incident.js';

const OPENED = '2026-12-16T09:00:00.000Z';
const LATER = '2026-12-16T09:04:00.000Z';

const base: Incident = {
  id: 'INC-1001',
  service: 'payments-api',
  title: 'Card authorisations failing',
  severity: 'critical',
  status: 'open',
  openedAt: OPENED,
  updatedAt: OPENED,
  tags: ['pager'],
};

/** Type-check a snippet in this folder; return "line:code" for each error. */
function errorsIn(code: string): string[] {
  return typeErrors(import.meta.dirname, code).map(
    (e) => `${e.line}:${e.code}`,
  );
}

describe('Task 1 · DTOs derived from Incident', () => {
  test('createIncident sets id, status and timestamps, and defaults severity and tags', () => {
    const created = createIncident(
      { service: 'checkout-api', title: 'p95 latency over 300 ms' },
      'INC-2001',
      OPENED,
    );
    expect(created).toEqual({
      id: 'INC-2001',
      service: 'checkout-api',
      title: 'p95 latency over 300 ms',
      severity: 'major',
      status: 'open',
      openedAt: OPENED,
      updatedAt: OPENED,
      tags: [],
    });
  });

  test('createIncident keeps the severity, tags and assignee the caller gave', () => {
    const created = createIncident(
      {
        service: 'payments-api',
        title: 'Card authorisations failing',
        severity: 'critical',
        tags: ['pager'],
        assignee: 'sam',
      },
      'INC-2002',
      OPENED,
    );
    expect(created.severity).toBe('critical');
    expect(created.tags).toEqual(['pager']);
    expect(created.assignee).toBe('sam');
  });

  test('applyUpdate applies the patch, moves updatedAt, and leaves the original alone', () => {
    const updated = applyUpdate(
      base,
      { status: 'acknowledged', assignee: 'sam' },
      LATER,
    );
    expect(updated).toEqual({
      ...base,
      status: 'acknowledged',
      assignee: 'sam',
      updatedAt: LATER,
    });
    expect(updated).not.toBe(base);
    expect(base.status).toBe('open');
    expect(base.updatedAt).toBe(OPENED);
  });

  test('summarize keeps exactly id, service, severity and status', () => {
    expect(summarize(base)).toEqual({
      id: 'INC-1001',
      service: 'payments-api',
      severity: 'critical',
      status: 'open',
    });
  });

  test('types: CreateIncident needs service and title, and refuses server-managed fields', () => {
    const errors = errorsIn(`
import type { CreateIncident } from './src/incident.js';
const ok: CreateIncident = { service: 'checkout-api', title: 'Slow' };
const withId: CreateIncident = { service: 'checkout-api', title: 'Slow', id: 'INC-1' };
const withStatus: CreateIncident = { service: 'checkout-api', title: 'Slow', status: 'open' };
const noTitle: CreateIncident = { service: 'checkout-api' };
void [ok, withId, withStatus, noTitle];
`);
    // A missing property is TS2741 on a plain object type and TS2322 on an intersection.
    expect(errors).toHaveLength(3);
    expect(errors.slice(0, 2)).toEqual(['4:2353', '5:2353']);
    expect(errors[2]).toMatch(/^6:(2322|2741)$/);
  });

  test('types: UpdateIncident is a partial patch that never carries id or timestamps', () => {
    const errors = errorsIn(`
import { applyUpdate, type Incident } from './src/incident.js';
declare const incident: Incident;
applyUpdate(incident, {}, 'now');
applyUpdate(incident, { assignee: 'sam' }, 'now');
applyUpdate(incident, { id: 'INC-9999' }, 'now');
applyUpdate(incident, { openedAt: 'yesterday' }, 'now');
applyUpdate(incident, { status: 'closed' }, 'now');
`);
    expect(errors).toEqual(['6:2353', '7:2353', '8:2322']);
  });

  test('types: IncidentSummary has only the summary fields', () => {
    const errors = errorsIn(`
import { summarize, type Incident } from './src/incident.js';
declare const incident: Incident;
const summary = summarize(incident);
const fine: string = summary.id + summary.service + summary.severity + summary.status;
const title = summary.title;
void [fine, title];
`);
    expect(errors).toEqual(['6:2339']);
  });
});

describe('Task 2 · typed event map and emitter', () => {
  test('emit calls the handlers for that event, in the order they were added', () => {
    const bus = createEmitter<IncidentEvents>();
    const calls: string[] = [];
    bus.on('incident.opened', (incident) => calls.push(`first ${incident.id}`));
    bus.on('incident.opened', (incident) =>
      calls.push(`second ${incident.id}`),
    );
    bus.on('incident.resolved', (summary) =>
      calls.push(`resolved ${summary.id}`),
    );
    bus.emit('incident.opened', base);
    expect(calls).toEqual(['first INC-1001', 'second INC-1001']);
  });

  test('emit passes the payload through, and an event nobody listens to is ignored', () => {
    const bus = createEmitter<IncidentEvents>();
    const seen: unknown[] = [];
    bus.on('check.payments-api.down', (check) => seen.push(check));
    expect(() =>
      bus.emit('incident.updated', { id: 'INC-1001', patch: {} }),
    ).not.toThrow();
    bus.emit('check.payments-api.down', {
      service: 'payments-api',
      status: 503,
      latencyMs: 87,
    });
    expect(seen).toEqual([
      { service: 'payments-api', status: 503, latencyMs: 87 },
    ]);
  });

  test('types: EventName is exactly the three incident events and one check event per service', () => {
    const errors = errorsIn(`
import type { EventName } from './src/events.js';
const all: Record<EventName, true> = {
  'incident.opened': true,
  'incident.updated': true,
  'incident.resolved': true,
  'check.checkout-api.down': true,
  'check.inventory-api.down': true,
  'check.payments-api.down': true,
};
const extra: Record<EventName, true> = { ...all, 'incident.closed': true };
void extra;
`);
    expect(errors).toEqual(['11:2353']);
  });

  test('types: unknown event names and wrong payloads are rejected', () => {
    const errors = errorsIn(`
import { createEmitter, type IncidentEvents } from './src/events.js';
const bus = createEmitter<IncidentEvents>();
bus.emit('incident.closed', { id: 'INC-1' });
bus.emit('incident.updated', { id: 'INC-1', patch: { id: 'INC-2' } });
bus.emit('check.search-api.down', { service: 'search-api', status: 503, latencyMs: 9 });
bus.emit('check.payments-api.down', { service: 'checkout-api', status: 503, latencyMs: 9 });
bus.emit('check.payments-api.down', { service: 'payments-api', status: 503, latencyMs: 9 });
`);
    expect(errors).toEqual(['4:2345', '5:2353', '6:2345', '7:2322']);
  });

  test('types: handlers get the payload type for their event, with no annotation', () => {
    const errors = errorsIn(`
import { createEmitter, type IncidentEvents } from './src/events.js';
const bus = createEmitter<IncidentEvents>();
bus.on('check.inventory-api.down', (check) => {
  const service: 'inventory-api' = check.service;
  void service;
});
bus.on('incident.resolved', (summary) => summary.title);
`);
    expect(errors).toEqual(['8:2339']);
  });
});

describe('Task 3 · per-service tables', () => {
  test('countOpenByService counts unresolved incidents and lists every service', () => {
    const incidents: Incident[] = [
      base,
      { ...base, id: 'INC-1002', status: 'acknowledged' },
      { ...base, id: 'INC-1003', status: 'resolved' },
      { ...base, id: 'INC-1004', service: 'checkout-api', status: 'mitigated' },
    ];
    expect(countOpenByService(incidents)).toEqual({
      'checkout-api': 1,
      'inventory-api': 0,
      'payments-api': 2,
    });
    expect(countOpenByService([])).toEqual({
      'checkout-api': 0,
      'inventory-api': 0,
      'payments-api': 0,
    });
  });

  test('types: SloTable needs every service and nothing else', () => {
    const errors = errorsIn(`
import type { SloTable } from './src/incident.js';
const missing: SloTable = { 'checkout-api': 300, 'inventory-api': 300 };
const unknown: SloTable = { 'checkout-api': 300, 'inventory-api': 300, 'payments-api': 250, 'search-api': 200 };
void [missing, unknown];
`);
    expect(errors).toEqual(['3:2741', '4:2353']);
  });
});
