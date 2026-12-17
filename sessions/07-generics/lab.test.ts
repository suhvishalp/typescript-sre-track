import { beforeAll, describe, expect, test } from 'vitest';
import {
  typeErrors,
  type TypeError as CompileError,
} from '../../tools/type-check.js';
import { whereEquals } from './src/contracts.js';
import { InMemoryRepository } from './src/in-memory-repository.js';

type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
type Severity = 'critical' | 'major' | 'minor';
type IncidentStatus = 'open' | 'acknowledged' | 'mitigated' | 'resolved';

interface Incident {
  readonly id: string;
  service: ServiceName;
  severity: Severity;
  status: IncidentStatus;
  openedAt: string;
}

// Insertion order matters: ties in a sort must keep this order.
const data: readonly Incident[] = [
  {
    id: 'INC-1001',
    service: 'checkout-api',
    severity: 'major',
    status: 'open',
    openedAt: '2026-12-16T09:00:00.000Z',
  },
  {
    id: 'INC-1002',
    service: 'payments-api',
    severity: 'critical',
    status: 'open',
    openedAt: '2026-12-16T09:12:00.000Z',
  },
  {
    id: 'INC-1003',
    service: 'inventory-api',
    severity: 'minor',
    status: 'mitigated',
    openedAt: '2026-12-16T08:40:00.000Z',
  },
  {
    id: 'INC-1004',
    service: 'checkout-api',
    severity: 'critical',
    status: 'resolved',
    openedAt: '2026-12-16T07:55:00.000Z',
  },
  {
    id: 'INC-1005',
    service: 'payments-api',
    severity: 'major',
    status: 'open',
    openedAt: '2026-12-16T09:20:00.000Z',
  },
];

const fresh = () => new InMemoryRepository<Incident>(data);

/** The ids on one page, or the error kind if list failed. */
function ids(result: ReturnType<InMemoryRepository<Incident>['list']>) {
  return result.ok
    ? result.value.items.map((item) => item.id)
    : result.error.kind;
}

describe('types: the compiler enforces the contracts', () => {
  // One snippet, checked once. Each line we expect to fail is tagged with a marker comment.
  const snippet = `
import { InMemoryRepository } from './src/in-memory-repository.js';
import { whereEquals, type Result } from './src/contracts.js';
interface Runbook { readonly id: string; title: string; minutes: number }
interface Metric { name: string; value: number }
const runbooks = new InMemoryRepository<Runbook>();
new InMemoryRepository<Metric>(); // @no-id
runbooks.list({ sortBy: 'minutes', order: 'desc' }); // @valid
runbooks.list({ sortBy: 'duration' }); // @bad-key
runbooks.get('RB-1').value; // @no-narrowing
const found = runbooks.get('RB-1');
if (found.ok) found.value.title.toUpperCase(); // @valid
runbooks.list({ filter: whereEquals('minutes', 15) }); // @valid
runbooks.list({ filter: whereEquals('minutes', '15') }); // @bad-value
const parsed: Result<number> = { ok: false, error: new Error('bad') }; // @default-error
void parsed;
`;
  const lines = snippet.split('\n');
  let errors: CompileError[] = [];

  /** The error codes reported on the line(s) tagged with this marker. */
  function codesAt(marker: string): number[] {
    const tagged = lines
      .map((text, index) => (text.includes(`// ${marker}`) ? index + 1 : 0))
      .filter((line) => line > 0);
    return errors.filter((e) => tagged.includes(e.line)).map((e) => e.code);
  }

  beforeAll(() => {
    errors = typeErrors(import.meta.dirname, snippet);
  }, 30_000);

  test('a repository of a type without an id is rejected (TODO 1b, 2a)', () => {
    expect(codesAt('@no-id')).toContain(2344);
  });

  test('sortBy only accepts property names of the item type (TODO 1c)', () => {
    expect(codesAt('@bad-key')).toContain(2322);
  });

  test('get() returns a Result: value needs an ok check first', () => {
    expect(codesAt('@no-narrowing')).toContain(2339);
  });

  test('whereEquals needs a value of the property type (TODO 1d)', () => {
    expect(codesAt('@bad-value')).toContain(2345);
  });

  test('Result<number> works because E defaults to Error (TODO 1a)', () => {
    expect(codesAt('@default-error')).toEqual([]);
  });

  test('correct code compiles: errors appear only on the tagged lines', () => {
    expect(codesAt('@valid')).toEqual([]);
    const expected = ['@no-id', '@bad-key', '@no-narrowing', '@bad-value'];
    const allowed = lines
      .map((text, index) =>
        expected.some((m) => text.includes(`// ${m}`)) ? index + 1 : 0,
      )
      .filter((line) => line > 0);
    const unexpected = errors.filter((e) => !allowed.includes(e.line));
    expect(
      unexpected.map((e) => `line ${e.line}: TS${e.code} ${e.message}`),
    ).toEqual([]);
  });
});

describe('get, save and remove (TODO 2)', () => {
  test('get returns the saved item, or a not-found error naming the id', () => {
    const repo = fresh();
    expect(repo.get('INC-1002')).toEqual({ ok: true, value: data[1] });
    const missing = repo.get('INC-9999');
    expect(missing).toMatchObject({
      ok: false,
      error: { kind: 'not-found', id: 'INC-9999' },
    });
    expect(missing.ok ? '' : missing.error.message).toContain('INC-9999');
  });

  test('save inserts, and replaces an item with the same id', () => {
    const repo = new InMemoryRepository<Incident>();
    const first = data[0]!;
    expect(repo.save(first)).toBe(first);
    const updated: Incident = { ...first, status: 'resolved' };
    repo.save(updated);
    expect(repo.get('INC-1001')).toEqual({ ok: true, value: updated });
  });

  test('remove returns the removed item; removing it again is not-found', () => {
    const repo = fresh();
    expect(repo.remove('INC-1003')).toEqual({ ok: true, value: data[2] });
    expect(repo.get('INC-1003')).toMatchObject({
      ok: false,
      error: { kind: 'not-found' },
    });
    expect(repo.remove('INC-1003')).toMatchObject({
      ok: false,
      error: { kind: 'not-found', id: 'INC-1003' },
    });
  });
});

describe('list: paginate, sort and filter (TODO 3)', () => {
  test('no query: page 1, default size 20, insertion order, total and hasNext', () => {
    expect(fresh().list()).toEqual({
      ok: true,
      value: { items: data, page: 1, pageSize: 20, total: 5, hasNext: false },
    });
  });

  test('pages of 2: hasNext is true until the last page', () => {
    const repo = fresh();
    const page1 = repo.list({ pageSize: 2 });
    expect(ids(page1)).toEqual(['INC-1001', 'INC-1002']);
    expect(page1).toMatchObject({
      ok: true,
      value: { page: 1, pageSize: 2, total: 5, hasNext: true },
    });
    expect(ids(repo.list({ pageSize: 2, page: 2 }))).toEqual([
      'INC-1003',
      'INC-1004',
    ]);
    const page3 = repo.list({ pageSize: 2, page: 3 });
    expect(ids(page3)).toEqual(['INC-1005']);
    expect(page3).toMatchObject({ ok: true, value: { hasNext: false } });
  });

  test('edges: a page that ends exactly at the last item, and a page past the end', () => {
    const repo = fresh();
    expect(repo.list({ pageSize: 5 })).toMatchObject({
      ok: true,
      value: { total: 5, hasNext: false },
    });
    expect(repo.list({ pageSize: 2, page: 4 })).toEqual({
      ok: true,
      value: { items: [], page: 4, pageSize: 2, total: 5, hasNext: false },
    });
  });

  test('a bad page or pageSize is an invalid-query error that says what to fix', () => {
    const repo = fresh();
    for (const query of [{ page: 0 }, { page: 1.5 }]) {
      const result = repo.list(query);
      expect(result).toMatchObject({
        ok: false,
        error: { kind: 'invalid-query' },
      });
      expect(result.ok ? '' : result.error.message).toMatch(/^page /);
    }
    for (const query of [
      { pageSize: 0 },
      { pageSize: 101 },
      { pageSize: 2.5 },
    ]) {
      const result = repo.list(query);
      expect(result).toMatchObject({
        ok: false,
        error: { kind: 'invalid-query' },
      });
      expect(result.ok ? '' : result.error.message).toMatch(/^pageSize /);
    }
  });

  test("sortBy sorts ascending, order: 'desc' descending; ties keep insertion order", () => {
    expect(ids(fresh().list({ sortBy: 'severity' }))).toEqual([
      'INC-1002',
      'INC-1004',
      'INC-1001',
      'INC-1005',
      'INC-1003',
    ]);
    expect(ids(fresh().list({ sortBy: 'openedAt' }))).toEqual([
      'INC-1004',
      'INC-1003',
      'INC-1001',
      'INC-1002',
      'INC-1005',
    ]);
    // 'desc' must flip the comparison, not reverse the array: ties stay in insertion order.
    expect(ids(fresh().list({ sortBy: 'severity', order: 'desc' }))).toEqual([
      'INC-1003',
      'INC-1001',
      'INC-1005',
      'INC-1002',
      'INC-1004',
    ]);
  });

  test('filter runs before paging: total counts the matching items only', () => {
    const result = fresh().list({
      filter: whereEquals('status', 'open'),
      pageSize: 2,
    });
    expect(ids(result)).toEqual(['INC-1001', 'INC-1002']);
    expect(result).toMatchObject({
      ok: true,
      value: { total: 3, hasNext: true },
    });
    expect(
      ids(
        fresh().list({
          filter: whereEquals('service', 'payments-api'),
          sortBy: 'openedAt',
          order: 'desc',
        }),
      ),
    ).toEqual(['INC-1005', 'INC-1002']);
  });

  test('the same class works for another record type (runbooks, sorted by a number)', () => {
    interface Runbook {
      readonly id: string;
      minutes: number;
    }
    const runbooks = new InMemoryRepository<Runbook>([
      { id: 'RB-checkout-latency', minutes: 15 },
      { id: 'RB-payments-failover', minutes: 5 },
      { id: 'RB-inventory-resync', minutes: 30 },
    ]);
    const result = runbooks.list({ sortBy: 'minutes' });
    expect(
      result.ok ? result.value.items.map((r) => r.minutes) : result.error.kind,
    ).toEqual([5, 15, 30]);
  });
});
