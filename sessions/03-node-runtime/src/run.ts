import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export type RunResult =
  | { kind: 'ok'; stdout: string; stderr: string }
  | { kind: 'failed'; exitCode: number | null; stderr: string }
  | { kind: 'timeout'; timeoutMs: number };

export interface RunOptions {
  timeoutMs: number;
}

/**
 * Run `cmd` with `args` — no shell, so arguments are never interpreted.
 * - exit code 0 → `ok` with stdout and stderr
 * - non-zero exit → `failed` with the exit code and stderr
 * - the program could not start (ENOENT, EACCES) or was killed by someone else's signal
 *   → `failed` with exitCode null and stderr (or the error message when stderr is empty)
 * - still running after `timeoutMs` → the child is killed and the result is `timeout`
 */
export async function runCommand(
  cmd: string,
  args: readonly string[],
  options: RunOptions,
): Promise<RunResult> {
  try {
    const { stdout } = await execFileAsync(cmd, [...args], {
      timeout: options.timeoutMs,
    });
    // TODO 1: also return stderr on success.
    return { kind: 'ok', stdout, stderr: '' };
  } catch {
    // TODO 2: catch the error and look at it. Node sets:
    //   error.killed === true        → we killed it because of the timeout
    //   typeof error.code === 'number' → the exit code; error.stderr has its stderr
    //   error.code is a string (ENOENT) → the program never started; use error.message
    return { kind: 'failed', exitCode: 1, stderr: '' };
  }
}
