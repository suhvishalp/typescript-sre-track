import { describe, expect, test } from 'vitest';
import { typeErrors } from '../../tools/type-check.js';
import {
  addTags,
  assign,
  formatIncident,
  openIncident,
  parseDuration,
} from './src/incidents.js';
import type { Clock } from './src/model.js';

const at =
  (time: string): Clock =>
  () =>
    `2026-12-16T${time}.000Z`;

/** Every error as readable text, so a failing test shows the compiler's message. */
function messages(errors: { line: number; code: number; message: string }[]) {
  return errors.map((e) => `line ${e.line}: TS${e.code} ${e.message}`);
}

/** Error codes the checker reports on one line of a snippet. */
function codesOn(errors: { line: number; code: number }[], line: number) {
  return errors.filter((error) => error.line === line).map((e) => e.code);
}

describe('Task 1 · model.ts contracts (checked by the compiler)', () => {
  test('Incident: id and tags are readonly, other fields can change', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `import type { Incident } from './src/model.js';
declare const incident: Incident;
incident.id = 'INC-2000';
incident.tags.push('p95');
incident.title = 'Still writable';
incident.status = 'acknowledged';
`,
    );
    expect(codesOn(errors, 3), 'assigning to id').toEqual([2540]);
    expect(codesOn(errors, 4), 'pushing to tags').toEqual([2339]);
    expect(codesOn(errors, 5), 'title stays writable').toEqual([]);
    expect(codesOn(errors, 6), 'status stays writable').toEqual([]);
  });

  test('Incident: assignee is optional', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `import type { Incident } from './src/model.js';
const incident: Incident = {
  id: 'INC-1001',
  service: 'checkout-api',
  title: 'Checkout p95 above 300 ms',
  severity: 'major',
  status: 'open',
  openedAt: '2026-12-16T09:00:00.000Z',
  updatedAt: '2026-12-16T09:00:00.000Z',
  tags: [],
};
const owner: string | undefined = incident.assignee;
void owner;
`,
    );
    expect(messages(errors)).toEqual([]);
  });

  test('NewIncident: only service and title are required; tags are optional; bad keys and values are rejected', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `import { openIncident } from './src/incidents.js';
const clock = () => '2026-12-16T09:00:00.000Z';
openIncident('INC-1', { service: 'checkout-api', title: 'p95 high' }, clock);
openIncident('INC-2', { service: 'checkout-api', title: 'p95 high', tags: ['p95'] }, clock);
openIncident('INC-3', { service: 'checkout-api', title: 'p95 high', severity: 'urgent' }, clock);
openIncident('INC-4', { service: 'checkout-api', title: 'p95 high', sevrity: 'major' }, clock);
openIncident('INC-5', { service: 'search-api', title: 'p95 high' }, clock);
openIncident('INC-6', { title: 'p95 high' }, clock);
`,
    );
    expect(codesOn(errors, 3), 'service + title is enough').toEqual([]);
    expect(codesOn(errors, 4), 'tags are allowed').toEqual([]);
    expect(codesOn(errors, 5), "'urgent' is not a Severity").toEqual([2322]);
    expect(codesOn(errors, 6), 'typo in a key').toEqual([2561]);
    expect(codesOn(errors, 7), 'unknown service').toEqual([2322]);
    expect(codesOn(errors, 8), 'service is required').toEqual([2345]);
  });

  test('Service: a readonly name, an optional dependsOn list, no unknown keys', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `import type { Service } from './src/model.js';
const checkout: Service = { name: 'checkout-api', team: 'payments-core', sloMs: 300 };
const withDeps: Service = { name: 'checkout-api', team: 'payments-core', sloMs: 300, dependsOn: ['payments-api'] };
checkout.name = 'inventory-api';
checkout.sloMs = 250;
const typo: Service = { name: 'checkout-api', team: 'payments-core', sloMS: 300 };
void withDeps; void typo;
`,
    );
    expect(codesOn(errors, 1), 'model.ts exports Service').toEqual([]);
    expect(codesOn(errors, 2), 'dependsOn may be left out').toEqual([]);
    expect(codesOn(errors, 3), 'dependsOn is allowed').toEqual([]);
    expect(codesOn(errors, 4), 'name is readonly').toEqual([2540]);
    expect(codesOn(errors, 5), 'sloMs stays writable').toEqual([]);
    expect(codesOn(errors, 6), 'typo in a key').toEqual([2561]);
  });
});

describe('Task 2 · openIncident, assign, addTags', () => {
  test('openIncident fills in the defaults: minor, no tags, open, both times from the clock', () => {
    const incident = openIncident(
      'INC-1001',
      { service: 'checkout-api', title: 'Checkout p95 above 300 ms' },
      at('09:00:00'),
    );
    expect(incident).toEqual({
      id: 'INC-1001',
      service: 'checkout-api',
      title: 'Checkout p95 above 300 ms',
      severity: 'minor',
      status: 'open',
      openedAt: '2026-12-16T09:00:00.000Z',
      updatedAt: '2026-12-16T09:00:00.000Z',
      tags: [],
    });
    expect('assignee' in incident, 'no assignee key at all').toBe(false);
  });

  test('openIncident keeps the severity and tags the caller gives', () => {
    // A variable, not a fresh literal, so this test file compiles before Task 1b is done.
    const input = {
      service: 'payments-api',
      title: 'Card authorisations failing',
      severity: 'critical',
      tags: ['acquirer', 'deploy'],
    } as const;
    const incident = openIncident('INC-1002', input, at('09:05:00'));
    expect(incident.severity).toBe('critical');
    expect(incident.tags).toEqual(['acquirer', 'deploy']);
    expect(incident.service).toBe('payments-api');
  });

  test('openIncident: the clock parameter has a default, so callers may leave it out', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `import { openIncident } from './src/incidents.js';
const incident = openIncident('INC-1', { service: 'inventory-api', title: 'Stock sync lagging' });
const opened: string = incident.openedAt;
void opened;
`,
    );
    expect(messages(errors)).toEqual([]);
  });

  test('assign returns a new incident with the assignee and a new updatedAt; the original is unchanged', () => {
    const opened = openIncident(
      'INC-1001',
      { service: 'checkout-api', title: 'Checkout p95 above 300 ms' },
      at('09:00:00'),
    );
    const assigned = assign(opened, 'dana', at('09:02:30'));
    expect(assigned).not.toBe(opened);
    expect(assigned.assignee).toBe('dana');
    expect(assigned.updatedAt).toBe('2026-12-16T09:02:30.000Z');
    expect(assigned.openedAt).toBe('2026-12-16T09:00:00.000Z');
    expect(assigned.id).toBe('INC-1001');
    expect(opened.assignee, 'original is untouched').toBeUndefined();
    expect(opened.updatedAt).toBe('2026-12-16T09:00:00.000Z');
  });

  test('addTags takes any number of tags, skips duplicates, and leaves the original alone', () => {
    const opened = openIncident(
      'INC-1001',
      { service: 'checkout-api', title: 'Checkout p95 above 300 ms' },
      at('09:00:00'),
    );
    const once = addTags(opened, 'latency');
    const more = addTags(once, 'eu-west-1', 'latency', 'p95');
    expect(once.tags).toEqual(['latency']);
    expect(more.tags).toEqual(['latency', 'eu-west-1', 'p95']);
    expect(opened.tags, 'original is untouched').toEqual([]);
    expect(more).not.toBe(once);
    expect(addTags(more).tags, 'no tags: same list').toEqual(more.tags);
  });
});

describe('Task 3 · formatIncident and parseDuration', () => {
  const incident = openIncident(
    'INC-1001',
    {
      service: 'checkout-api',
      title: 'Checkout p95 above 300 ms in eu-west-1 since 08:50',
      severity: 'major',
    },
    at('09:00:00'),
  );

  test('formatIncident with no options: 40-character title, no tags', () => {
    expect(formatIncident(incident)).toBe(
      'INC-1001 [major] checkout-api: Checkout p95 above 300 ms in eu-west-1… (open, unassigned)',
    );
  });

  test('formatIncident options: showTags and maxTitle', () => {
    const tagged = addTags(assign(incident, 'dana', at('09:02:30')), 'p95');
    expect(formatIncident(tagged, { showTags: true, maxTitle: 100 })).toBe(
      'INC-1001 [major] checkout-api: Checkout p95 above 300 ms in eu-west-1 since 08:50 (open, @dana) #p95',
    );
    expect(formatIncident(tagged, { maxTitle: 12 })).toBe(
      'INC-1001 [major] checkout-api: Checkout p9… (open, @dana)',
    );
    expect(formatIncident(incident, { showTags: true }), 'no tags yet').toBe(
      formatIncident(incident),
    );
  });

  test('parseDuration turns one duration into milliseconds', () => {
    expect(parseDuration('250ms')).toBe(250);
    expect(parseDuration('30s')).toBe(30_000);
    expect(parseDuration('5m')).toBe(300_000);
    expect(parseDuration('2h')).toBe(7_200_000);
  });

  test('parseDuration turns a list into a list, and rejects bad input with a clear message', () => {
    expect(parseDuration(['1s', '1m'])).toEqual([1_000, 60_000]);
    expect(parseDuration([])).toEqual([]);
    expect(() => parseDuration('5 minutes')).toThrow(
      'invalid duration: "5 minutes"',
    );
    expect(() => parseDuration(['1s', 'soon'])).toThrow(
      'invalid duration: "soon"',
    );
  });

  test('parseDuration overloads: a string gives number, a list gives number[], nothing else is accepted', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `import { parseDuration } from './src/incidents.js';
const one: number = parseDuration('5m');
const many: number[] = parseDuration(['5m', '1h']);
const wrong: number = parseDuration(['5m']);
parseDuration(300);
declare const either: string | string[];
parseDuration(either);
void one; void many; void wrong;
`,
    );
    expect(codesOn(errors, 2), 'string -> number').toEqual([]);
    expect(codesOn(errors, 3), 'list -> number[]').toEqual([]);
    expect(codesOn(errors, 4), 'a list never gives a number').toEqual([2322]);
    expect(codesOn(errors, 5), 'no overload takes a number').toEqual([2769]);
    expect(
      codesOn(errors, 7),
      'the implementation signature is not callable',
    ).toEqual([2769]);
  });
});
