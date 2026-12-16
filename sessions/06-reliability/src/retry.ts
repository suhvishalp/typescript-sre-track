export type RetryOptions = {
  /** Extra attempts after the first one. 0 means "try once". */
  retries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  /** Decides whether a failure is worth another attempt (5xx, 429, network: yes; 4xx: no). */
  isRetryable: (error: unknown) => boolean;
  /** Injected so tests never really wait. */
  sleep: (ms: number) => Promise<void>;
  /** Injected so tests are deterministic. Returns a number in [0, 1), like Math.random. */
  random: () => number;
};

/**
 * Full jitter: a random delay between 0 and the exponential ceiling.
 * ceiling = min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1)); delay = floor(random() * ceiling).
 */
export function backoffDelay(
  attempt: number,
  baseDelayMs: number,
  maxDelayMs: number,
  random: () => number,
): number {
  // TODO 1: Exponential ceiling, capped at maxDelayMs, times random(), rounded down.
  void attempt;
  void maxDelayMs;
  void random;
  return baseDelayMs;
}

/**
 * Calls fn until it succeeds, a failure is not retryable, or the retries run out.
 * fn receives the attempt number (1, 2, 3, ...). The last error is rethrown unchanged.
 */
export async function retry<T>(
  fn: (attempt: number) => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  // TODO 2: Throw a RangeError unless retries is a whole number >= 0.
  // TODO 3: Loop: return on success. On failure, rethrow if the error is not retryable
  //         or this was the last allowed attempt. Otherwise sleep(backoffDelay(...)) and go again.
  //         Use options.sleep and options.random, never setTimeout or Math.random.
  void options;
  return fn(1);
}
