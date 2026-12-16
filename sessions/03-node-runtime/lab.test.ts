import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { diskReport } from './src/disk-report.js';
import { runCommand } from './src/run.js';

// Every child process in these tests is the node binary running Vitest,
// so they pass on macOS, Linux and Windows without any shell commands.
const node = process.execPath;

describe('diskReport', () => {
  let root: string;

  async function file(relative: string, bytes: number): Promise<void> {
    const full = path.join(root, ...relative.split('/'));
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, 'x'.repeat(bytes));
  }

  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'opsctl-test-'));
    await file('boot.log', 10);
    await file('checkout-api/access.log', 300);
    await file('checkout-api/access.log.1', 1200);
    await file('payments-api/access.log', 300);
    await file('payments-api/archive/2026-12-15.log', 800);
    await mkdir(path.join(root, 'inventory-api'));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  test('totals every file in nested directories', async () => {
    const report = await diskReport(root, { top: 3 });
    expect(report.totalBytes).toBe(2610);
    expect(report.fileCount).toBe(5);
  });

  test('lists the top N largest files with relative / paths, biggest first', async () => {
    const report = await diskReport(root, { top: 3 });
    expect(report.largest).toEqual([
      { path: 'checkout-api/access.log.1', bytes: 1200 },
      { path: 'payments-api/archive/2026-12-15.log', bytes: 800 },
      { path: 'checkout-api/access.log', bytes: 300 },
    ]);
  });

  test('breaks size ties by path, A to Z', async () => {
    const report = await diskReport(root, { top: 4 });
    expect(report.largest.map((entry) => entry.path)).toEqual([
      'checkout-api/access.log.1',
      'payments-api/archive/2026-12-15.log',
      'checkout-api/access.log',
      'payments-api/access.log',
    ]);
  });

  test('returns every file when top is larger than the file count', async () => {
    const report = await diskReport(root, { top: 50 });
    expect(report.largest).toHaveLength(5);
    expect(report.largest.at(-1)).toEqual({ path: 'boot.log', bytes: 10 });
  });

  test('top 0 still totals everything but lists nothing', async () => {
    const report = await diskReport(root, { top: 0 });
    expect(report).toEqual({ totalBytes: 2610, fileCount: 5, largest: [] });
  });

  test('an empty file counts as a file of 0 bytes', async () => {
    await file('empty.log', 0);
    const report = await diskReport(root, { top: 10 });
    expect(report.fileCount).toBe(6);
    expect(report.largest.at(-1)).toEqual({ path: 'empty.log', bytes: 0 });
  });

  test('an empty directory gives an empty report', async () => {
    const report = await diskReport(path.join(root, 'inventory-api'), {
      top: 3,
    });
    expect(report).toEqual({ totalBytes: 0, fileCount: 0, largest: [] });
  });

  test('a missing directory rejects with ENOENT', async () => {
    await expect(
      diskReport(path.join(root, 'nope'), { top: 3 }),
    ).rejects.toMatchObject({ code: 'ENOENT' });
  });

  test('a negative or fractional top is a RangeError', async () => {
    await expect(diskReport(root, { top: -1 })).rejects.toThrow(RangeError);
    await expect(diskReport(root, { top: 1.5 })).rejects.toThrow(RangeError);
  });
});

describe('runCommand', () => {
  test('exit 0 is ok, with stdout', async () => {
    const result = await runCommand(node, ['-e', "console.log('healthy')"], {
      timeoutMs: 5000,
    });
    expect(result).toMatchObject({ kind: 'ok' });
    if (result.kind === 'ok') expect(result.stdout.trim()).toBe('healthy');
  });

  test('a non-zero exit is failed, with the exit code and stderr', async () => {
    const result = await runCommand(
      node,
      ['-e', "console.error('db: connection refused'); process.exit(3)"],
      { timeoutMs: 5000 },
    );
    expect(result).toMatchObject({ kind: 'failed', exitCode: 3 });
    if (result.kind === 'failed') {
      expect(result.stderr.trim()).toBe('db: connection refused');
    }
  });

  test('a command that runs too long is a timeout, and is killed', async () => {
    const started = Date.now();
    const result = await runCommand(
      node,
      ['-e', 'setTimeout(() => {}, 4000)'],
      {
        timeoutMs: 200,
      },
    );
    expect(result).toEqual({ kind: 'timeout', timeoutMs: 200 });
    expect(Date.now() - started).toBeLessThan(3000);
  });

  test('a program that does not exist is failed with exitCode null', async () => {
    const result = await runCommand(
      path.join(os.tmpdir(), 'opsctl-no-such-program'),
      [],
      { timeoutMs: 5000 },
    );
    expect(result).toMatchObject({ kind: 'failed', exitCode: null });
    if (result.kind === 'failed') expect(result.stderr).toContain('ENOENT');
  });

  test('arguments are passed as-is: no shell, no injection', async () => {
    const hostile = 'checkout-api; echo INJECTED && echo $HOME';
    const result = await runCommand(
      node,
      ['-e', 'console.log(process.argv[1])', hostile],
      { timeoutMs: 5000 },
    );
    expect(result).toMatchObject({ kind: 'ok' });
    if (result.kind === 'ok') expect(result.stdout.trim()).toBe(hostile);
  });
});
