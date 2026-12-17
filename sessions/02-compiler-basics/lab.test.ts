import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import ts from 'typescript';
import { beforeAll, describe, expect, test } from 'vitest';

const execFileAsync = promisify(execFile);
const workspace = path.join(import.meta.dirname, 'workspace');
const configPath = path.join(workspace, 'tsconfig.json');
const tscBin = path.resolve('node_modules', 'typescript', 'bin', 'tsc');

// The shapes the lab's modules export. The tests load the workspace's own source files
// at runtime (the workspace is a separate project with its own tsconfig.json).
interface LogEntry {
  timestamp: string;
  service: string;
  method: string;
  path: string;
  status: number;
  latencyMs: number;
  requestId: string;
}
type Slowest = [service: string, latencyMs: number];
interface Summary {
  total: number;
  errors: number;
  p95Ms: number;
  slowest: Slowest | null;
  perService: Map<string, number>;
}
interface Thresholds {
  p95Ms: number;
  maxErrorRate: number;
}
interface LabModules {
  parseLine: (line: string) => LogEntry | null;
  percentile: (values: number[], p: number) => number;
  summarize: (entries: LogEntry[]) => Summary;
  fail: (message: string) => never;
  parseThresholds: (text: string) => Thresholds;
  formatReport: (summary: Summary, thresholds: Thresholds) => string[];
}

/** Import a workspace source file by path, so the root type check doesn't follow it. */
async function load(file: string): Promise<Record<string, unknown>> {
  const url = pathToFileURL(path.join(workspace, 'src', file)).href;
  return (await import(url)) as Record<string, unknown>;
}

let lab = {} as LabModules;
let fixtureLines: string[] = [];

beforeAll(async () => {
  lab = {
    ...(await load('log-line.ts')),
    ...(await load('summary.ts')),
    ...(await load('config.ts')),
    ...(await load('report.ts')),
  } as unknown as LabModules;
  const text = await readFile(
    path.join(workspace, 'fixtures', 'access.log'),
    'utf8',
  );
  fixtureLines = text.split(/\r?\n/).filter((line) => line.trim() !== '');
});

/** Read workspace/tsconfig.json the way tsc does (comments and trailing commas allowed). */
function readOptions(): ts.CompilerOptions {
  const { config, error } = ts.readConfigFile(configPath, ts.sys.readFile);
  if (error) {
    throw new Error(ts.flattenDiagnosticMessageText(error.messageText, '\n'));
  }
  return ts.parseJsonConfigFileContent(config, ts.sys, workspace).options;
}

function parsedFixture(): LogEntry[] {
  return fixtureLines
    .map((line) => lab.parseLine(line))
    .filter((entry) => entry !== null);
}

describe('task 1 · workspace/tsconfig.json', () => {
  test('moduleResolution matches module: both NodeNext', () => {
    const options = readOptions();
    expect(options.module).toBe(ts.ModuleKind.NodeNext);
    expect(
      options.moduleResolution === undefined ||
        options.moduleResolution === ts.ModuleResolutionKind.NodeNext,
      'moduleResolution must be NodeNext (or left out)',
    ).toBe(true);
  });

  test('target is ES2022 or newer', () => {
    expect(readOptions().target).toBeGreaterThanOrEqual(ts.ScriptTarget.ES2022);
  });

  test('noEmit is on: tsc only checks this workspace', () => {
    expect(readOptions().noEmit).toBe(true);
  });
});

describe('task 3 · strict mode', () => {
  test('strict is true', () => {
    expect(readOptions().strict).toBe(true);
  });

  test('tsc -p workspace reports no errors', async () => {
    let output = '';
    try {
      await execFileAsync(
        process.execPath,
        // --noEmit here as well, so the test never writes files, whatever the config says.
        [tscBin, '-p', workspace, '--noEmit', '--pretty', 'false'],
        { timeout: 60_000 },
      );
    } catch (error) {
      const failure = error as { stdout?: string; stderr?: string };
      output = `${failure.stdout ?? ''}${failure.stderr ?? ''}`;
    }
    expect(output, 'tsc output').toBe('');
  }, 60_000);
});

describe('parseLine', () => {
  test('turns a valid line into a typed record', () => {
    expect(
      lab.parseLine(
        '2026-12-16T09:00:01.120Z checkout-api GET /cart 200 123ms req-7f3a',
      ),
    ).toEqual({
      timestamp: '2026-12-16T09:00:01.120Z',
      service: 'checkout-api',
      method: 'GET',
      path: '/cart',
      status: 200,
      latencyMs: 123,
      requestId: 'req-7f3a',
    });
  });

  test('returns null for lines that are not in the format', () => {
    expect(lab.parseLine('WARN connection pool exhausted, retrying')).toBe(
      null,
    );
    expect(
      lab.parseLine(
        '2026-12-16T09:00:05.730Z payments-api GET /charges/ch_1 200 abcms req-7f43',
      ),
    ).toBe(null);
    expect(lab.parseLine('')).toBe(null);
  });
});

describe('summarize', () => {
  test('percentile uses the nearest-rank method', () => {
    expect(lab.percentile([300, 100, 200, 400], 50)).toBe(200);
    expect(lab.percentile([300, 100, 200, 400], 95)).toBe(400);
    expect(lab.percentile([], 95)).toBe(0);
  });

  test('parses 10 of the 12 fixture lines; counts requests, 5xx errors and p95', () => {
    expect(fixtureLines).toHaveLength(12);
    const summary = lab.summarize(parsedFixture());
    expect(summary.total).toBe(10);
    expect(summary.errors).toBe(2);
    expect(summary.p95Ms).toBe(2003);
  });

  test('counts requests per service (numbers, not NaN)', () => {
    const summary = lab.summarize(parsedFixture());
    expect([...summary.perService]).toEqual([
      ['checkout-api', 5],
      ['inventory-api', 3],
      ['payments-api', 2],
    ]);
  });

  test('slowest is a [service, latencyMs] tuple', () => {
    expect(lab.summarize(parsedFixture()).slowest).toEqual([
      'payments-api',
      2003,
    ]);
    expect(lab.summarize([]).slowest).toBe(null);
  });
});

describe('thresholds', () => {
  test('fail always throws', () => {
    expect(() => lab.fail('boom')).toThrow('boom');
  });

  test('parseThresholds reads a valid file', () => {
    expect(
      lab.parseThresholds('{ "p95Ms": 300, "maxErrorRate": 0.05 }'),
    ).toEqual({ p95Ms: 300, maxErrorRate: 0.05 });
  });

  test('parseThresholds rejects text that is not JSON', () => {
    expect(() => lab.parseThresholds('p95Ms=300')).toThrow(
      /^thresholds: invalid JSON \(/,
    );
  });

  test('parseThresholds rejects a field that is not a number, and names it', () => {
    expect(() =>
      lab.parseThresholds('{ "p95Ms": "300ms", "maxErrorRate": 0.05 }'),
    ).toThrow('thresholds: p95Ms must be a number, got "300ms"');
    expect(() => lab.parseThresholds('{ "p95Ms": 300 }')).toThrow(
      'thresholds: maxErrorRate must be a number, got undefined',
    );
  });
});

test('the full report for the fixture', () => {
  const summary = lab.summarize(parsedFixture());
  expect(lab.formatReport(summary, { p95Ms: 300, maxErrorRate: 0.05 })).toEqual(
    [
      'requests 10, errors 2, p95 2003 ms',
      'slowest: payments-api 2003 ms',
      '  checkout-api   5',
      '  inventory-api  3',
      '  payments-api   2',
      'p95 2003 ms (limit 300): BREACH',
      'error rate 20.0% (limit 5.0%): BREACH',
    ],
  );
});
