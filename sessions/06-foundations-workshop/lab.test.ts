import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { typeErrors } from '../../tools/type-check.js';
import {
  type DiskSample,
  availability,
  burnRate,
  daysUntilFull,
  errorBudget,
} from './src/capacity.js';

const execFileAsync = promisify(execFile);
const workspace = path.join(import.meta.dirname, 'workspace');
const tscBin = path.resolve('node_modules', 'typescript', 'bin', 'tsc');

interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

/** Run a node script and collect its output, whatever the exit code. */
async function run(args: string[]): Promise<RunResult> {
  try {
    const { stdout, stderr } = await execFileAsync(process.execPath, args, {
      timeout: 60_000,
    });
    return { code: 0, stdout, stderr };
  } catch (error) {
    const failure = error as {
      code?: number;
      stdout?: string;
      stderr?: string;
    };
    return {
      code: typeof failure.code === 'number' ? failure.code : 1,
      stdout: failure.stdout ?? '',
      stderr: failure.stderr ?? '',
    };
  }
}

describe('TODO 1 · availability', () => {
  test('measures the percentage of requests that succeeded', () => {
    const result = availability({ total: 1_200_000, failed: 600 });
    expect(result.kind).toBe('measured');
    if (result.kind === 'measured') expect(result.percent).toBeCloseTo(99.95);
    expect(availability({ total: 4, failed: 0 })).toEqual({
      kind: 'measured',
      percent: 100,
    });
  });

  test('no requests is no traffic, not 0% and not NaN', () => {
    expect(availability({ total: 0, failed: 0 })).toEqual({
      kind: 'no-traffic',
    });
  });

  test('impossible counts are invalid, with a reason', () => {
    for (const counts of [
      { total: 10, failed: 11 },
      { total: -1, failed: 0 },
      { total: 10, failed: -2 },
    ]) {
      const result = availability(counts);
      expect(result.kind, JSON.stringify(counts)).toBe('invalid');
      if (result.kind === 'invalid') expect(result.reason).not.toBe('');
    }
  });
});

describe('TODO 2 · errorBudget', () => {
  test('99.9% over 30 days allows 43.2 bad minutes', () => {
    const budget = errorBudget(12);
    expect(budget.allowedMinutes).toBeCloseTo(43.2);
    expect(budget.spentMinutes).toBe(12);
    expect(budget.remainingMinutes).toBeCloseTo(31.2);
    expect(budget.remainingPercent).toBeCloseTo(72.22, 1);
    expect(budget.exhausted).toBe(false);
  });

  test('an overspent budget goes negative and is exhausted', () => {
    const budget = errorBudget(51);
    expect(budget.remainingMinutes).toBeCloseTo(-7.8);
    expect(budget.remainingPercent).toBeCloseTo(-18.06, 1);
    expect(budget.exhausted).toBe(true);
  });

  test('uses the policy it is given', () => {
    const budget = errorBudget(0, { objective: 99.5, windowDays: 7 });
    expect(budget.allowedMinutes).toBeCloseTo(50.4);
    expect(budget.remainingPercent).toBeCloseTo(100);
  });
});

describe('TODO 3 · burnRate', () => {
  test('compares the error rate with the budget, and picks the alert', () => {
    const page = burnRate({ total: 30_000, failed: 450 }); // 1.5% errors
    expect(page.kind).toBe('rate');
    if (page.kind === 'rate') {
      expect(page.rate).toBeCloseTo(15);
      expect(page.alert).toBe('page');
    }
    expect(burnRate({ total: 50_000, failed: 350 })).toMatchObject({
      kind: 'rate',
      alert: 'ticket',
    });
    expect(burnRate({ total: 50_000, failed: 25 })).toMatchObject({
      kind: 'rate',
      alert: 'none',
    });
  });

  test('passes no-traffic and invalid results through from availability', () => {
    expect(burnRate({ total: 0, failed: 0 })).toEqual({ kind: 'no-traffic' });
    expect(burnRate({ total: 5, failed: 9 }).kind).toBe('invalid');
  });
});

describe('TODO 4 · daysUntilFull', () => {
  const growing: DiskSample[] = [
    { at: '2026-12-01T00:00:00.000Z', usedGb: 300 },
    { at: '2026-12-06T00:00:00.000Z', usedGb: 322 },
    { at: '2026-12-11T00:00:00.000Z', usedGb: 350 },
  ];

  test('extrapolates from the first and last sample', () => {
    expect(daysUntilFull(500, growing)).toBeCloseTo(30);
    expect(daysUntilFull(400, growing)).toBeCloseTo(10);
  });

  test('is 0 when the disk is already full', () => {
    expect(daysUntilFull(350, growing)).toBe(0);
  });

  test('is null when it cannot tell: flat, shrinking, or fewer than two samples', () => {
    const flat = [
      { at: '2026-12-01T00:00:00.000Z', usedGb: 120 },
      { at: '2026-12-11T00:00:00.000Z', usedGb: 120 },
    ];
    expect(daysUntilFull(200, flat)).toBeNull();
    expect(daysUntilFull(500, [...growing].reverse())).toBeNull();
    expect(daysUntilFull(500, growing.slice(0, 1))).toBeNull();
    expect(daysUntilFull(500, [])).toBeNull();
  });
});

describe('the types are contracts', () => {
  test('the checker rejects unsafe use of the results', () => {
    const errors = typeErrors(
      import.meta.dirname,
      `
import { availability, daysUntilFull, errorBudget } from './src/capacity.js';
const result = availability({ total: 10, failed: 1 });
const percent: number = result.percent;
const budget = errorBudget(10);
budget.remainingMinutes = 99;
const days: number = daysUntilFull(500, []);
availability({ total: 10 });
if (result.kind === 'measured') console.log(result.percent.toFixed(1));
void percent;
void days;
`,
    );
    expect(errors.map(({ line, code }) => ({ line, code }))).toEqual([
      { line: 4, code: 2339 }, // percent only exists after narrowing
      { line: 6, code: 2540 }, // results are readonly
      { line: 7, code: 2322 }, // number | null is not a number
      { line: 8, code: 2345 }, // failed is required
    ]);
  });
});

describe('TODO 5 · submit a working build', () => {
  let outDir = '';
  let build: RunResult = { code: -1, stdout: '', stderr: '' };

  beforeAll(async () => {
    outDir = await mkdtemp(path.join(os.tmpdir(), 'sre-06-'));
    // Same as `npx tsc -p sessions/06-foundations-workshop/workspace`, but into a temp folder.
    build = await run([tscBin, '-p', workspace, '--outDir', outDir]);
    // The emitted files are ES modules; tell Node so, since the temp folder has no package.json.
    await writeFile(path.join(outDir, 'package.json'), '{"type":"module"}');
  }, 60_000);

  afterAll(async () => {
    if (outDir) await rm(outDir, { recursive: true, force: true });
  });

  test('src/demo.ts has the checker switched on', async () => {
    const demo = await readFile(
      path.join(import.meta.dirname, 'src', 'demo.ts'),
      'utf8',
    );
    expect(demo).not.toMatch(/@ts-nocheck/);
  });

  test('tsc builds src/ with no errors', () => {
    expect(build.stdout + build.stderr, 'tsc output').toBe('');
    expect(build.code).toBe(0);
  });

  test('the built demo prints the capacity report', async () => {
    const result = await run([path.join(outDir, 'demo.js')]);
    expect(result.stderr).toBe('');
    expect(result.stdout.trimEnd().split(/\r?\n/)).toEqual([
      'capacity report · 30-day window · objective 99.9%',
      'checkout-api   99.950%   budget 31.2 of 43.2 min (72%) · burn 7.0x ticket',
      'inventory-api  99.850%   budget -7.8 of 43.2 min (-18%) EXHAUSTED · burn 15.0x PAGE',
      'payments-api   99.930%   budget 23.2 of 43.2 min (54%) · burn no traffic',
      'disk postgres-data  full in 30.0 days',
      'disk logs           not growing',
    ]);
  });
});
