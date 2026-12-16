/**
 * opsctl — a tiny on-call CLI.
 *
 *   npm run lab -- 03 demo                              disk report of the fixtures
 *   npm run lab -- 03 demo disk <dir> --top 5 --json    disk report of any directory
 *   npm run lab -- 03 demo exec -- node --version       run a program with a timeout
 *
 * Exit codes: 0 ok · 1 the operation failed · 2 usage error · 124 timeout (like GNU `timeout`).
 */
import path from 'node:path';
import { parseArgs } from 'node:util';
import { diskReport } from './disk-report.js';
import { runCommand } from './run.js';

const usage = [
  'usage: opsctl disk [dir] [--top N] [--json]',
  '       opsctl exec [--timeout-ms N] -- <program> [args...]',
].join('\n');

const fixtures = path.join(import.meta.dirname, '..', 'fixtures', 'var-log');

function parse() {
  try {
    return parseArgs({
      options: {
        top: { type: 'string', default: '3' },
        json: { type: 'boolean', default: false },
        'timeout-ms': { type: 'string', default: '2000' },
      },
      allowPositionals: true,
    });
  } catch (error) {
    console.error(`opsctl: ${(error as Error).message}\n${usage}`);
    return undefined;
  }
}

async function disk(dir: string, top: number, json: boolean): Promise<number> {
  try {
    const report = await diskReport(dir, { top });
    if (json) {
      console.log(JSON.stringify(report, null, 2));
      return 0;
    }
    console.log(`disk report for ${path.relative(process.cwd(), dir) || '.'}`);
    console.log(
      `  total: ${report.totalBytes} bytes in ${report.fileCount} files`,
    );
    console.log(`  largest ${report.largest.length}:`);
    for (const file of report.largest) {
      console.log(`  ${String(file.bytes).padStart(8)}  ${file.path}`);
    }
    return 0;
  } catch (error) {
    const code =
      (error as NodeJS.ErrnoException).code ?? (error as Error).message;
    console.error(`opsctl: cannot report on ${dir}: ${code}`);
    return 1;
  }
}

async function exec(
  program: string,
  args: string[],
  timeoutMs: number,
): Promise<number> {
  const result = await runCommand(program, args, { timeoutMs });
  switch (result.kind) {
    case 'ok':
      process.stdout.write(result.stdout);
      return 0;
    case 'failed':
      console.error(
        `opsctl: ${program} failed (exit ${result.exitCode}): ${result.stderr.trim()}`,
      );
      return result.exitCode ?? 1;
    case 'timeout':
      console.error(
        `opsctl: ${program} timed out after ${result.timeoutMs} ms`,
      );
      return 124;
  }
}

async function main(): Promise<number> {
  const parsed = parse();
  if (!parsed) return 2;
  const { values, positionals } = parsed;
  const [command = 'disk', ...rest] = positionals;
  const top = Number(values.top);
  const timeoutMs = Number(values['timeout-ms']);
  if (
    !Number.isInteger(top) ||
    top < 0 ||
    !Number.isInteger(timeoutMs) ||
    timeoutMs <= 0
  ) {
    console.error(
      `opsctl: --top and --timeout-ms must be whole numbers\n${usage}`,
    );
    return 2;
  }
  if (command === 'disk')
    return disk(path.resolve(rest[0] ?? fixtures), top, values.json);
  if (command === 'exec') {
    const [program = process.execPath, ...args] = rest;
    return exec(program, rest.length > 0 ? args : ['--version'], timeoutMs);
  }
  console.error(`opsctl: unknown command "${command}"\n${usage}`);
  return 2;
}

process.exitCode = await main();
