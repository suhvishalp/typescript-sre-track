import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import ts from 'typescript';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

const execFileAsync = promisify(execFile);
const workspace = path.join(import.meta.dirname, 'workspace');
const configPath = path.join(workspace, 'tsconfig.json');
const tscBin = path.resolve('node_modules', 'typescript', 'bin', 'tsc');

interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

/** Run a node script and collect its output, whatever the exit code. */
async function run(
  args: string[],
  env: NodeJS.ProcessEnv = {},
): Promise<RunResult> {
  try {
    const { stdout, stderr } = await execFileAsync(process.execPath, args, {
      env: { ...process.env, ...env },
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

/** Read workspace/tsconfig.json the way tsc does (comments and trailing commas allowed). */
function readOptions(): ts.CompilerOptions {
  const { config, error } = ts.readConfigFile(configPath, ts.sys.readFile);
  if (error) {
    throw new Error(ts.flattenDiagnosticMessageText(error.messageText, '\n'));
  }
  return ts.parseJsonConfigFileContent(config, ts.sys, workspace).options;
}

describe('workspace/tsconfig.json', () => {
  test('exists, and tsc can read it', () => {
    expect(existsSync(configPath), 'create workspace/tsconfig.json').toBe(true);
    expect(() => readOptions()).not.toThrow();
  });

  test('rootDir is ./src and outDir is ./dist', () => {
    const options = readOptions();
    expect(options.rootDir).toBe(
      path.join(workspace, 'src').replaceAll('\\', '/'),
    );
    expect(options.outDir).toBe(
      path.join(workspace, 'dist').replaceAll('\\', '/'),
    );
  });

  test('strict mode is on', () => {
    expect(readOptions().strict).toBe(true);
  });

  test('module is NodeNext, so imports follow Node.js ES module rules', () => {
    expect(readOptions().module).toBe(ts.ModuleKind.NodeNext);
  });
});

describe('build and run', () => {
  let outDir = '';
  let build: RunResult = { code: -1, stdout: '', stderr: '' };

  beforeAll(async () => {
    outDir = await mkdtemp(path.join(os.tmpdir(), 'sre-01-'));
    // Same as `npx tsc -p workspace`, but the output goes to a temp folder.
    build = await run([tscBin, '-p', workspace, '--outDir', outDir]);
  }, 60_000);

  afterAll(async () => {
    if (outDir) await rm(outDir, { recursive: true, force: true });
  });

  test('tsc reports no errors', () => {
    expect(build.stdout + build.stderr, 'tsc output').toBe('');
    expect(build.code).toBe(0);
  });

  test('emits health.js and slo.js at the top of outDir (because rootDir is src)', () => {
    expect(existsSync(path.join(outDir, 'health.js'))).toBe(true);
    expect(existsSync(path.join(outDir, 'slo.js'))).toBe(true);
  });

  test('the emitted JavaScript has no types left in it', async () => {
    const slo = await readFile(path.join(outDir, 'slo.js'), 'utf8');
    const health = await readFile(path.join(outDir, 'health.js'), 'utf8');
    expect(slo).not.toMatch(/\binterface\b/);
    expect(slo).not.toMatch(/\btype Verdict\b/);
    expect(slo).not.toMatch(/sloMs: number/);
    expect(health).not.toMatch(/HealthCheck/);
  });

  test('the built report prints the expected lines', async () => {
    const result = await run([path.join(outDir, 'health.js')], {
      SLO_MS: undefined,
    });
    expect(result.stderr).toBe('');
    expect(result.stdout.trimEnd().split(/\r?\n/)).toEqual([
      'health report (SLO 300 ms)',
      'checkout-api   200   123 ms  OK',
      'inventory-api  200   412 ms  SLOW',
      'payments-api   503    87 ms  DOWN',
      '1 of 3 healthy',
    ]);
  });

  test('SLO_MS from the environment changes the verdicts', async () => {
    const result = await run([path.join(outDir, 'health.js')], {
      SLO_MS: '100',
    });
    expect(result.stdout.trimEnd().split(/\r?\n/)).toEqual([
      'health report (SLO 100 ms)',
      'checkout-api   200   123 ms  SLOW',
      'inventory-api  200   412 ms  SLOW',
      'payments-api   503    87 ms  DOWN',
      '0 of 3 healthy',
    ]);
  });
});
