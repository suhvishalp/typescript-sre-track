import { describe, expect, test } from 'vitest';
import { typeErrors } from '../../tools/type-check.js';
import { InMemoryIncidentRepository } from './src/adapters.js';
import { IncidentService } from './src/incident-service.js';
import type { Clock, IncidentRepository, Notifier } from './src/ports.js';
import type { Incident } from './src/types.js';

// ---------- fakes: tiny classes that implement the ports ----------

class FakeClock implements Clock {
  private current = new Date('2026-12-17T09:00:00.000Z');
  now(): Date {
    return new Date(this.current);
  }
  advance(minutes: number): void {
    this.current = new Date(this.current.getTime() + minutes * 60_000);
  }
}

class RecordingNotifier implements Notifier {
  readonly paged: string[] = [];
  page(incident: Readonly<Incident>): void {
    this.paged.push(incident.id);
  }
}

function setup() {
  const repo = new InMemoryIncidentRepository();
  const clock = new FakeClock();
  const notifier = new RecordingNotifier();
  const service = new IncidentService(repo, clock, notifier);
  return { repo, clock, notifier, service };
}

function incident(id: string): Incident {
  return {
    id,
    service: 'checkout-api',
    title: 'Checkout 5xx above SLO',
    severity: 'major',
    status: 'open',
    openedAt: '2026-12-17T09:00:00.000Z',
    updatedAt: '2026-12-17T09:00:00.000Z',
    tags: [],
  };
}

// ---------- Task 1: the repository ----------

describe('InMemoryIncidentRepository', () => {
  test('nextId hands out INC-1001, INC-1002, ... and each repository counts on its own', () => {
    const repo = new InMemoryIncidentRepository();
    expect([repo.nextId(), repo.nextId()]).toEqual(['INC-1001', 'INC-1002']);
    expect(new InMemoryIncidentRepository().nextId()).toBe('INC-1001');
  });

  test('save then findById returns the incident; an unknown id gives undefined', () => {
    const repo = new InMemoryIncidentRepository();
    repo.save(incident('INC-1001'));
    expect(repo.findById('INC-1001')?.title).toBe('Checkout 5xx above SLO');
    expect(repo.findById('INC-9999')).toBeUndefined();
  });

  test('list returns every saved incident in the order first saved; saving the same id replaces it', () => {
    const repo = new InMemoryIncidentRepository();
    repo.save(incident('INC-1001'));
    repo.save(incident('INC-1002'));
    repo.save({ ...incident('INC-1001'), status: 'resolved' });
    expect(repo.list().map((i) => `${i.id} ${i.status}`)).toEqual([
      'INC-1001 resolved',
      'INC-1002 open',
    ]);
  });
});

// ---------- Task 2: the service ----------

describe('IncidentService', () => {
  test('open creates an open incident with the next id and timestamps from the injected clock, and saves it', () => {
    const { repo, service } = setup();
    const opened = service.open({
      service: 'payments-api',
      title: 'Card auth failing',
      severity: 'major',
    });
    expect(opened).toEqual({
      id: 'INC-1001',
      service: 'payments-api',
      title: 'Card auth failing',
      severity: 'major',
      status: 'open',
      openedAt: '2026-12-17T09:00:00.000Z',
      updatedAt: '2026-12-17T09:00:00.000Z',
      tags: [],
    });
    expect(repo.findById('INC-1001')).toEqual(opened);
  });

  test('open pages critical incidents only', () => {
    const { notifier, service } = setup();
    service.open({
      service: 'inventory-api',
      title: 'Sync lag',
      severity: 'minor',
    });
    service.open({
      service: 'checkout-api',
      title: '5xx',
      severity: 'critical',
    });
    service.open({ service: 'payments-api', title: 'Slow', severity: 'major' });
    expect(notifier.paged).toEqual(['INC-1002']);
  });

  test('acknowledge sets the status, the assignee and updatedAt (from the clock)', () => {
    const { clock, repo, service } = setup();
    const { id } = service.open({
      service: 'checkout-api',
      title: '5xx',
      severity: 'critical',
    });
    clock.advance(4);
    const result = service.acknowledge(id, 'priya');
    expect(result).toEqual({
      ok: true,
      value: expect.objectContaining({
        id,
        status: 'acknowledged',
        assignee: 'priya',
        openedAt: '2026-12-17T09:00:00.000Z',
        updatedAt: '2026-12-17T09:04:00.000Z',
      }),
    });
    expect(repo.findById(id)?.status).toBe('acknowledged');
  });

  test('acknowledge on an unknown id is a not-found error result', () => {
    const { service } = setup();
    expect(service.acknowledge('INC-9999', 'priya')).toEqual({
      ok: false,
      error: { kind: 'not-found', id: 'INC-9999' },
    });
  });

  test('acknowledging twice is an invalid-transition error result', () => {
    const { service } = setup();
    const { id } = service.open({
      service: 'checkout-api',
      title: '5xx',
      severity: 'major',
    });
    service.acknowledge(id, 'priya');
    expect(service.acknowledge(id, 'sam')).toEqual({
      ok: false,
      error: {
        kind: 'invalid-transition',
        id,
        from: 'acknowledged',
        to: 'acknowledged',
      },
    });
  });

  test('resolve works from open or acknowledged; resolving twice is an error result', () => {
    const { clock, service } = setup();
    const a = service.open({
      service: 'checkout-api',
      title: '5xx',
      severity: 'major',
    });
    const b = service.open({
      service: 'payments-api',
      title: 'Slow',
      severity: 'minor',
    });
    service.acknowledge(b.id, 'sam');
    clock.advance(30);
    const resolvedA = service.resolve(a.id);
    expect(resolvedA.ok && resolvedA.value.status).toBe('resolved');
    expect(resolvedA.ok && resolvedA.value.updatedAt).toBe(
      '2026-12-17T09:30:00.000Z',
    );
    const resolvedB = service.resolve(b.id);
    expect(resolvedB.ok && resolvedB.value.status).toBe('resolved');
    expect(service.resolve(a.id)).toEqual({
      ok: false,
      error: {
        kind: 'invalid-transition',
        id: a.id,
        from: 'resolved',
        to: 'resolved',
      },
    });
    expect(service.resolve('INC-9999')).toEqual({
      ok: false,
      error: { kind: 'not-found', id: 'INC-9999' },
    });
  });

  test('the service works with ANY IncidentRepository: a plain-object fake, not the in-memory class', () => {
    const saved: string[] = [];
    const fakeRepo: IncidentRepository = {
      nextId: () => 'INC-4242',
      findById: () => undefined,
      list: () => [],
      save: (item) => {
        saved.push(`${item.id} ${item.status}`);
      },
    };
    const service = new IncidentService(
      fakeRepo,
      new FakeClock(),
      new RecordingNotifier(),
    );
    service.open({ service: 'checkout-api', title: '5xx', severity: 'minor' });
    expect(saved).toEqual(['INC-4242 open']);
  });
});

// ---------- the compiler's view: what must NOT compile ----------

describe('type checks', () => {
  test('the service keeps its dependencies private (TS2341 outside the class)', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `
import { IncidentService } from './src/incident-service.js';
import { InMemoryIncidentRepository, SystemClock, ConsoleNotifier } from './src/adapters.js';
const service = new IncidentService(new InMemoryIncidentRepository(), new SystemClock(), new ConsoleNotifier());
service.repo;
service.clock;
service.notifier;
`,
    );
    expect(errors.map((e) => `${e.line} ${e.code}`)).toEqual([
      '5 2341',
      '6 2341',
      '7 2341',
    ]);
  });

  test('the constructor accepts any object with the right shape, and rejects the wrong shape', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `
import { IncidentService } from './src/incident-service.js';
const repo = { nextId: () => 'INC-1', findById: () => undefined, list: () => [], save: () => {} };
new IncidentService(repo, { now: () => new Date() }, { page: () => {} });
new IncidentService(repo, { now: () => '2026-12-17' }, { page: () => {} });
`,
    );
    expect(errors.map((e) => `${e.line} ${e.code}`)).toEqual(['5 2322']);
  });

  test('LineNotifier is abstract: it cannot be created, but its subclass is a Notifier', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `
import { LineNotifier, ConsoleNotifier } from './src/adapters.js';
import type { Notifier } from './src/ports.js';
new LineNotifier();
const notifier: Notifier = new ConsoleNotifier();
void notifier;
`,
    );
    expect(errors.map((e) => `${e.line} ${e.code}`)).toEqual(['4 2511']);
  });

  test('index.ts exports the public API and hides the legacy code and internal helpers', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `
import { IncidentService, InMemoryIncidentRepository, SystemClock, ConsoleNotifier } from './src/index.js';
import type { Clock, Notifier, IncidentRepository, Incident, NewIncident, Result, WorkflowError } from './src/index.js';
import { handleCommand } from './src/index.js';
import { formatPage } from './src/index.js';
import type { LegacyCommand } from './src/index.js';
`,
    );
    expect(errors.map((e) => `${e.line} ${e.code}`)).toEqual([
      '4 2305',
      '5 2305',
      '6 2305',
    ]);
  });
});
