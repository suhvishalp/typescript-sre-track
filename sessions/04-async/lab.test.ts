import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { checkAll, type Target } from './src/check-all.js';

// A fake target says how long its check takes and whether it fails.
interface FakeTarget extends Target {
  delayMs: number;
  fail?: string;
}

function target(name: string, delayMs: number, fail?: string): FakeTarget {
  return {
    name,
    url: `http://127.0.0.1:4020/services/${name}/health`,
    delayMs,
    fail,
  };
}

// A fake check that counts how many checks are running at the same moment.
function fakeCheck() {
  const stats = {
    inFlight: 0,
    maxInFlight: 0,
    started: [] as string[],
    signals: new Map<string, AbortSignal>(),
  };
  async function check(t: FakeTarget, signal: AbortSignal): Promise<void> {
    stats.inFlight++;
    stats.maxInFlight = Math.max(stats.maxInFlight, stats.inFlight);
    stats.started.push(t.name);
    stats.signals.set(t.name, signal);
    try {
      await sleep(t.delayMs, undefined, { signal }); // honours the timeout signal
      if (t.fail) throw new Error(t.fail);
    } finally {
      stats.inFlight--;
    }
  }
  return { check, stats };
}

describe('checkAll', () => {
  test('returns one result per target, in input order, even when later ones finish first', async () => {
    const { check } = fakeCheck();
    const targets = [
      target('checkout-api', 40),
      target('inventory-api', 5),
      target('payments-api', 20),
    ];
    const results = await checkAll(targets, check, {
      concurrency: 3,
      timeoutMs: 500,
    });
    expect(results.map((r) => [r.target, r.status])).toEqual([
      ['checkout-api', 'up'],
      ['inventory-api', 'up'],
      ['payments-api', 'up'],
    ]);
  });

  test('reports latency for targets that are up', async () => {
    const { check } = fakeCheck();
    const [result] = await checkAll([target('checkout-api', 30)], check, {
      concurrency: 1,
      timeoutMs: 500,
    });
    expect(result).toMatchObject({ target: 'checkout-api', status: 'up' });
    if (result?.status === 'up') {
      expect(result.latencyMs).toBeGreaterThanOrEqual(25);
      expect(result.latencyMs).toBeLessThan(400);
      expect(Number.isInteger(result.latencyMs)).toBe(true);
    }
  });

  test('never runs more than `concurrency` checks at once', async () => {
    const { check, stats } = fakeCheck();
    const targets = Array.from({ length: 10 }, (_, i) =>
      target(`replica-${i}`, 10 + (i % 3) * 5),
    );
    const results = await checkAll(targets, check, {
      concurrency: 3,
      timeoutMs: 500,
    });
    expect(results).toHaveLength(10);
    expect(stats.maxInFlight).toBe(3);
  });

  test('concurrency 1 runs the checks one after another, in input order', async () => {
    const { check, stats } = fakeCheck();
    const targets = [target('a', 15), target('b', 5), target('c', 10)];
    await checkAll(targets, check, { concurrency: 1, timeoutMs: 500 });
    expect(stats.maxInFlight).toBe(1);
    expect(stats.started).toEqual(['a', 'b', 'c']);
  });

  test('starts the next check as soon as a slot frees up (a pool, not batches)', async () => {
    const { check, stats } = fakeCheck();
    // slow takes 120 ms. With batches of 2, `third` would wait for slow; with a pool it starts after fast.
    const targets = [
      target('slow', 120),
      target('fast', 5),
      target('third', 5),
    ];
    const started = performance.now();
    await checkAll(targets, check, { concurrency: 2, timeoutMs: 500 });
    expect(stats.started).toEqual(['slow', 'fast', 'third']);
    expect(performance.now() - started).toBeLessThan(240);
  });

  test('a failing check is `down` with the error message, and the others still run', async () => {
    const { check } = fakeCheck();
    const targets = [
      target('checkout-api', 5),
      target('payments-api', 5, '503 Service Unavailable'),
      target('inventory-api', 5),
    ];
    const results = await checkAll(targets, check, {
      concurrency: 1,
      timeoutMs: 500,
    });
    expect(results[0]).toMatchObject({ target: 'checkout-api', status: 'up' });
    expect(results[1]).toEqual({
      target: 'payments-api',
      status: 'down',
      reason: '503 Service Unavailable',
    });
    expect(results[2]).toMatchObject({ target: 'inventory-api', status: 'up' });
  });

  test('a check that throws synchronously or rejects with a non-Error is `down`, not a crash', async () => {
    const targets = [target('sync-throw', 0), target('string-reject', 0)];
    const results = await checkAll(
      targets,
      (t) => {
        if (t.name === 'sync-throw') throw new Error('bad url');
        return Promise.reject('connection reset');
      },
      { concurrency: 2, timeoutMs: 500 },
    );
    expect(results).toEqual([
      { target: 'sync-throw', status: 'down', reason: 'bad url' },
      { target: 'string-reject', status: 'down', reason: 'connection reset' },
    ]);
  });

  test('a check slower than timeoutMs is `timeout`, its signal is aborted, and the sweep is not held up', async () => {
    const { check, stats } = fakeCheck();
    const targets = [
      target('checkout-api-canary', 2000),
      target('checkout-api', 5),
    ];
    const started = performance.now();
    const results = await checkAll(targets, check, {
      concurrency: 2,
      timeoutMs: 50,
    });
    expect(results[0]).toEqual({
      target: 'checkout-api-canary',
      status: 'timeout',
      timeoutMs: 50,
    });
    expect(results[1]).toMatchObject({ target: 'checkout-api', status: 'up' });
    expect(stats.signals.get('checkout-api-canary')?.aborted).toBe(true);
    expect(stats.signals.get('checkout-api')?.aborted).toBe(false);
    expect(performance.now() - started).toBeLessThan(1000);
  });

  test('a check that ignores its signal still times out on schedule', async () => {
    const results = await checkAll([target('stuck', 0)], () => sleep(300), {
      concurrency: 1,
      timeoutMs: 30,
    });
    expect(results).toEqual([
      { target: 'stuck', status: 'timeout', timeoutMs: 30 },
    ]);
  });

  test('no targets → no results', async () => {
    const { check } = fakeCheck();
    expect(
      await checkAll([], check, { concurrency: 4, timeoutMs: 100 }),
    ).toEqual([]);
  });

  test('concurrency and timeoutMs must be positive integers', async () => {
    const { check } = fakeCheck();
    const targets = [target('checkout-api', 1)];
    await expect(
      checkAll(targets, check, { concurrency: 0, timeoutMs: 100 }),
    ).rejects.toThrow(RangeError);
    await expect(
      checkAll(targets, check, { concurrency: 1.5, timeoutMs: 100 }),
    ).rejects.toThrow(RangeError);
    await expect(
      checkAll(targets, check, { concurrency: 2, timeoutMs: 0 }),
    ).rejects.toThrow(RangeError);
  });
});
