import { describe, expect, test } from 'vitest';
import { typeErrors } from '../../tools/type-check.js';
import {
  classify,
  isHealthCheck,
  readChecks,
  route,
  type CheckResult,
} from './src/checks.js';
import { transition, type IncidentEvent } from './src/incident.js';
import type { Incident, IncidentStatus } from './src/types.js';

const AT = '2026-12-16T09:05:00.000Z';

function incident(status: IncidentStatus, assignee?: string): Incident {
  return {
    id: 'INC-1001',
    service: 'payments-api',
    title: 'payments-api returning 503',
    severity: 'critical',
    status,
    openedAt: '2026-12-16T09:00:00.000Z',
    updatedAt: '2026-12-16T09:00:00.000Z',
    ...(assignee === undefined ? {} : { assignee }),
    tags: ['payments'],
  };
}

/** Apply an event and fail the test if it was refused. */
function accept(from: Incident, event: IncidentEvent): Incident {
  const result = transition(from, event);
  if (!result.ok) throw new Error(`refused: ${result.error}`);
  return result.incident;
}

/** Line numbers (1-based) of the errors with this code. */
function linesWith(errors: { line: number; code: number }[], code: number) {
  return errors.filter((e) => e.code === code).map((e) => e.line);
}

describe('task 1 · CheckResult, assertNever and classify', () => {
  test('classify: ok up to the SLO, slow above it', () => {
    expect(
      classify({ service: 'checkout-api', status: 200, latencyMs: 123 }, 300),
    ).toEqual({ kind: 'ok', service: 'checkout-api', latencyMs: 123 });
    expect(
      classify({ service: 'checkout-api', status: 200, latencyMs: 300 }, 300),
    ).toEqual({ kind: 'ok', service: 'checkout-api', latencyMs: 300 });
    expect(
      classify({ service: 'inventory-api', status: 200, latencyMs: 412 }, 300),
    ).toEqual({
      kind: 'slow',
      service: 'inventory-api',
      latencyMs: 412,
      sloMs: 300,
    });
  });

  test('classify: 5xx is down, status 0 is a timeout', () => {
    expect(
      classify({ service: 'payments-api', status: 503, latencyMs: 87 }, 300),
    ).toEqual({ kind: 'down', service: 'payments-api', status: 503 });
    expect(
      classify({ service: 'payments-api', status: 0, latencyMs: 5000 }, 300),
    ).toEqual({ kind: 'timeout', service: 'payments-api', afterMs: 5000 });
  });

  test('CheckResult is a discriminated union: fields are only reachable after narrowing', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `import type { CheckResult } from './src/checks.js';
declare const result: CheckResult;
export const a = result.latencyMs;
export const b = result.kind === 'slow' ? result.sloMs : 0;
export const c = result.kind === 'down' ? result.status : 0;
export const bad: CheckResult = { kind: 'down', service: 'x', latencyMs: 87 };
`,
    );
    expect(
      linesWith(errors, 2339),
      'reading latencyMs before narrowing',
    ).toEqual([3]);
    expect(errors.filter((e) => e.line === 4 || e.line === 5)).toEqual([]);
    expect(
      errors.some((e) => e.line === 6),
      'a down result with latencyMs and no status must be rejected',
    ).toBe(true);
  });

  test('assertNever makes a forgotten case a compile error', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `import { assertNever, type CheckResult } from './src/checks.js';
export function label(result: CheckResult): string {
  switch (result.kind) {
    case 'ok': return 'ok';
    case 'slow': return 'slow';
    case 'down': return 'down';
    default: return assertNever(result);
  }
}
export function full(result: CheckResult): string {
  switch (result.kind) {
    case 'ok': case 'slow': case 'down': case 'timeout': return result.kind;
    default: return assertNever(result);
  }
}
`,
    );
    // line 7: the 'timeout' variant reaches assertNever; line 13 handles every kind.
    expect(errors.map((e) => [e.line, e.code])).toEqual([[7, 2345]]);
  });
});

describe('task 2 · route', () => {
  test('down and timeout page as critical', () => {
    expect(
      route({ kind: 'down', service: 'payments-api', status: 503 }),
    ).toEqual({
      action: 'page',
      severity: 'critical',
      summary: 'payments-api is down (HTTP 503)',
    });
    expect(
      route({ kind: 'timeout', service: 'payments-api', afterMs: 5000 }),
    ).toEqual({
      action: 'page',
      severity: 'critical',
      summary: 'payments-api timed out after 5000 ms',
    });
  });

  test('slow opens a ticket: major above twice the SLO, otherwise minor', () => {
    const slow = (latencyMs: number): CheckResult => ({
      kind: 'slow',
      service: 'inventory-api',
      latencyMs,
      sloMs: 300,
    });
    expect(route(slow(412))).toEqual({
      action: 'ticket',
      severity: 'minor',
      summary: 'inventory-api is slow: 412 ms (SLO 300 ms)',
    });
    expect(route(slow(600))).toMatchObject({ severity: 'minor' });
    expect(route(slow(730))).toEqual({
      action: 'ticket',
      severity: 'major',
      summary: 'inventory-api is slow: 730 ms (SLO 300 ms)',
    });
  });

  test('ok needs no action', () => {
    expect(
      route({ kind: 'ok', service: 'checkout-api', latencyMs: 123 }),
    ).toEqual({ action: 'none' });
  });
});

describe('task 3 · IncidentEvent and transition', () => {
  test('acknowledge: open → acknowledged, records the assignee and time, input untouched', () => {
    const before = incident('open');
    const result = transition(before, {
      type: 'acknowledge',
      assignee: 'alice',
      at: AT,
    });
    expect(result).toEqual({
      ok: true,
      incident: {
        ...before,
        status: 'acknowledged',
        assignee: 'alice',
        updatedAt: AT,
      },
    });
    expect(before.status, 'the input incident must not change').toBe('open');
    expect(before.assignee).toBeUndefined();
  });

  test('mitigate, then resolve with a resolution; resolve also works straight from acknowledged', () => {
    const mitigated = accept(incident('acknowledged', 'alice'), {
      type: 'mitigate',
      at: AT,
    });
    expect(mitigated.status).toBe('mitigated');
    const resolved = accept(mitigated, {
      type: 'resolve',
      resolution: 'rolled back',
      at: '2026-12-16T09:30:00.000Z',
    });
    expect(resolved).toMatchObject({
      status: 'resolved',
      resolution: 'rolled back',
      assignee: 'alice',
      updatedAt: '2026-12-16T09:30:00.000Z',
    });
    expect(
      accept(incident('acknowledged', 'bob'), {
        type: 'resolve',
        resolution: 'false alarm',
        at: AT,
      }).status,
    ).toBe('resolved');
  });

  test('reopen: resolved → open, and the old resolution is cleared', () => {
    const resolved = { ...incident('resolved', 'alice'), resolution: 'fixed' };
    const reopened = accept(resolved, { type: 'reopen', at: AT });
    expect(reopened.status).toBe('open');
    expect(reopened.resolution).toBeUndefined();
    expect(reopened.updatedAt).toBe(AT);
  });

  test('invalid transitions return { ok: false } with a clear message instead of throwing', () => {
    expect(transition(incident('open'), { type: 'mitigate', at: AT })).toEqual({
      ok: false,
      error: 'cannot mitigate an incident that is open',
    });
    expect(
      transition(incident('resolved'), {
        type: 'acknowledge',
        assignee: 'alice',
        at: AT,
      }),
    ).toEqual({
      ok: false,
      error: 'cannot acknowledge an incident that is resolved',
    });
    expect(
      transition(incident('open'), {
        type: 'resolve',
        resolution: 'x',
        at: AT,
      }),
    ).toEqual({ ok: false, error: 'cannot resolve an incident that is open' });
    expect(
      transition(incident('mitigated'), { type: 'reopen', at: AT }),
    ).toEqual({
      ok: false,
      error: 'cannot reopen an incident that is mitigated',
    });
  });

  test('IncidentEvent is a discriminated union: each event needs its own fields', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `import { transition } from './src/incident.js';
import type { Incident } from './src/types.js';
declare const incident: Incident;
transition(incident, { type: 'acknowledge', at: 'now' });
transition(incident, { type: 'resolve', at: 'now' });
transition(incident, { type: 'explode', at: 'now' });
transition(incident, { type: 'mitigate', at: 'now' });
const result = transition(incident, { type: 'reopen', at: 'now' });
export const status = result.incident.status;
export const ok = result.ok ? result.incident.status : result.error;
`,
    );
    const lines = (n: number) => errors.filter((e) => e.line === n).length;
    expect(lines(4), 'acknowledge without an assignee').toBeGreaterThan(0);
    expect(lines(5), 'resolve without a resolution').toBeGreaterThan(0);
    expect(lines(6), "an event type that doesn't exist").toBeGreaterThan(0);
    expect(lines(7), 'mitigate needs only `at`').toBe(0);
    expect(
      lines(9),
      'result.incident before checking result.ok',
    ).toBeGreaterThan(0);
    expect(lines(10), 'narrowed on result.ok').toBe(0);
  });
});

describe('task 4 · isHealthCheck and readChecks', () => {
  test('isHealthCheck accepts only objects with the right field types', () => {
    expect(
      isHealthCheck({ service: 'checkout-api', status: 200, latencyMs: 123 }),
    ).toBe(true);
    const bad: unknown[] = [
      null,
      undefined,
      'checkout-api',
      42,
      [],
      {},
      { service: 'checkout-api', status: '200', latencyMs: 123 },
      { service: 'checkout-api', status: 200 },
      { service: 7, status: 200, latencyMs: 123 },
    ];
    for (const value of bad) {
      expect(isHealthCheck(value), JSON.stringify(value) ?? 'undefined').toBe(
        false,
      );
    }
  });

  test('readChecks keeps valid entries, counts rejected ones, and refuses non-arrays', () => {
    const json = JSON.stringify([
      { service: 'checkout-api', status: 200, latencyMs: 123 },
      { service: 'inventory-api', status: '200' },
      null,
      { service: 'payments-api', status: 503, latencyMs: 87 },
    ]);
    expect(readChecks(json)).toEqual({
      checks: [
        { service: 'checkout-api', status: 200, latencyMs: 123 },
        { service: 'payments-api', status: 503, latencyMs: 87 },
      ],
      rejected: 2,
    });
    expect(readChecks('[]')).toEqual({ checks: [], rejected: 0 });
    expect(() => readChecks('{"service":"checkout-api"}')).toThrow(
      'expected a JSON array of health checks',
    );
  });

  test('isHealthCheck is a type predicate: it narrows unknown', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `import { isHealthCheck } from './src/checks.js';
declare const value: unknown;
export const latency = isHealthCheck(value) ? value.latencyMs : 0;
`,
    );
    expect(errors).toEqual([]);
  });
});
