export interface Target {
  name: string;
  url: string;
}

export type CheckResult =
  | { target: string; status: 'up'; latencyMs: number }
  | { target: string; status: 'down'; reason: string }
  | { target: string; status: 'timeout'; timeoutMs: number };

/**
 * A single health check. Resolve = the target is up. Reject = it is down.
 * It receives an AbortSignal that fires when the check runs out of time;
 * a well-behaved check passes it on (for example `fetch(url, { signal })`).
 */
export type Check<T extends Target> = (
  target: T,
  signal: AbortSignal,
) => Promise<unknown>;

export interface CheckAllOptions {
  /** At most this many checks run at the same time. A positive integer. */
  concurrency: number;
  /** A check still running after this many ms is reported as `timeout` and its signal is aborted. */
  timeoutMs: number;
}

/**
 * Run `check` for every target, at most `concurrency` at a time.
 * Returns one result per target, in input order. One failure never stops the rest.
 * Rejects with a RangeError when concurrency or timeoutMs is not a positive integer.
 */
export async function checkAll<T extends Target>(
  targets: readonly T[],
  check: Check<T>,
  options: CheckAllOptions,
): Promise<CheckResult[]> {
  // TODO 1: reject with a RangeError when concurrency or timeoutMs is not a positive integer.
  if (options.concurrency < 1) return [];

  // TODO 2: bounded concurrency. Start min(concurrency, targets.length) workers.
  //         Each worker takes the next index from a shared counter, runs that check,
  //         and stores the result at the same index (input order), until none are left.
  //         Right now every check starts at once.

  // TODO 3: per-check timeout. Give each check its own AbortController, start a timer
  //         for timeoutMs that aborts it, race the check against the timer, and always
  //         clearTimeout in a finally. Report `timeout` when the timer wins.

  // TODO 4: `up` needs the real latency (performance.now() before and after, rounded).
  //         `down` needs the error message (error instanceof Error ? error.message : String(error)).
  //         A check that throws synchronously must also become `down`.
  return Promise.all(
    targets.map(async (target): Promise<CheckResult> => {
      try {
        await check(target, new AbortController().signal);
        return { target: target.name, status: 'up', latencyMs: 0 };
      } catch {
        return { target: target.name, status: 'down', reason: 'unknown' };
      }
    }),
  );
}
