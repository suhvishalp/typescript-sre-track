import { describe, expect, test, vi } from 'vitest';
import { CircuitBreaker, CircuitOpenError } from './src/breaker.js';
import { backoffDelay, retry, type RetryOptions } from './src/retry.js';

class HttpError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}
const isRetryable = (error: unknown) =>
  error instanceof HttpError && (error.status === 429 || error.status >= 500);

/** Options with a recording fake sleep and a fixed random: nothing ever really waits. */
function setup(overrides: Partial<RetryOptions> = {}) {
  const delays: number[] = [];
  const options: RetryOptions = {
    retries: 3,
    baseDelayMs: 100,
    maxDelayMs: 1_000,
    isRetryable,
    sleep: async (ms) => {
      delays.push(ms);
    },
    random: () => 0.5,
    ...overrides,
  };
  return { options, delays };
}

/** A fake dependency that fails with the given errors, then returns 'ok'. */
function flaky(...failures: Error[]) {
  return vi.fn(async (attempt: number) => {
    const failure = failures[attempt - 1];
    if (failure) throw failure;
    return 'ok';
  });
}

describe('backoffDelay (full jitter)', () => {
  test.each([
    // attempt, random, expected: floor(random * min(max, base * 2 ** (attempt - 1)))
    [1, 0.5, 50],
    [2, 0.5, 100],
    [3, 0.5, 200],
    [4, 0.5, 400],
    [5, 0.5, 500], // ceiling capped at maxDelayMs 1000
    [9, 0.999, 999],
    [3, 0, 0],
  ])('attempt %i with random %f waits %i ms', (attempt, random, expected) => {
    expect(backoffDelay(attempt, 100, 1_000, () => random)).toBe(expected);
  });
});

describe('retry', () => {
  test('returns the first success without sleeping', async () => {
    const { options, delays } = setup();
    const fn = flaky();
    await expect(retry(fn, options)).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(delays).toEqual([]);
  });

  test('retries retryable failures with growing jittered delays', async () => {
    const { options, delays } = setup();
    const fn = flaky(
      new HttpError(503),
      new HttpError(429),
      new HttpError(500),
    );
    await expect(retry(fn, options)).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(4);
    expect(delays).toEqual([50, 100, 200]);
  });

  test('passes the attempt number to fn', async () => {
    const { options } = setup();
    const fn = flaky(new HttpError(502), new HttpError(502));
    await retry(fn, options);
    expect(fn.mock.calls.map(([attempt]) => attempt)).toEqual([1, 2, 3]);
  });

  test('caps every delay at maxDelayMs', async () => {
    const { options, delays } = setup({
      retries: 5,
      maxDelayMs: 300,
      random: () => 0.999,
    });
    const fn = flaky(...Array.from({ length: 5 }, () => new HttpError(503)));
    await retry(fn, options);
    expect(delays).toEqual([99, 199, 299, 299, 299]);
  });

  test('uses the injected random for every delay', async () => {
    const randoms = [0.1, 0.9, 0];
    const { options, delays } = setup({ random: () => randoms.shift() ?? 0 });
    await retry(
      flaky(new HttpError(503), new HttpError(503), new HttpError(503)),
      options,
    );
    expect(delays).toEqual([10, 180, 0]);
  });

  test('does not retry a non-retryable failure', async () => {
    const { options, delays } = setup();
    const notFound = new HttpError(404);
    const fn = flaky(notFound);
    await expect(retry(fn, options)).rejects.toBe(notFound);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(delays).toEqual([]);
  });

  test('asks isRetryable about the actual error', async () => {
    const seen: unknown[] = [];
    const { options } = setup({
      isRetryable: (error) => {
        seen.push(error);
        return false;
      },
    });
    const boom = new HttpError(500);
    await expect(retry(flaky(boom), options)).rejects.toBe(boom);
    expect(seen).toEqual([boom]);
  });

  test('gives up after `retries` extra attempts and rethrows the LAST error', async () => {
    const { options, delays } = setup({ retries: 2 });
    const last = new HttpError(504);
    const fn = flaky(
      new HttpError(500),
      new HttpError(502),
      last,
      new HttpError(503),
    );
    await expect(retry(fn, options)).rejects.toBe(last);
    expect(fn).toHaveBeenCalledTimes(3);
    expect(delays).toEqual([50, 100]);
  });

  test('retries: 0 means exactly one attempt', async () => {
    const { options } = setup({ retries: 0 });
    const fn = flaky(new HttpError(503));
    await expect(retry(fn, options)).rejects.toBeInstanceOf(HttpError);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  test('rejects a negative or fractional retry count with a RangeError', async () => {
    const fn = flaky();
    await expect(
      retry(fn, setup({ retries: -1 }).options),
    ).rejects.toBeInstanceOf(RangeError);
    await expect(
      retry(fn, setup({ retries: 1.5 }).options),
    ).rejects.toBeInstanceOf(RangeError);
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('CircuitBreaker', () => {
  function makeBreaker() {
    let clock = 0;
    const breaker = new CircuitBreaker({
      failureThreshold: 3,
      resetTimeoutMs: 10_000,
      now: () => clock,
    });
    return {
      breaker,
      advance: (ms: number) => {
        clock += ms;
      },
    };
  }
  const down = vi.fn(async (): Promise<string> => {
    throw new HttpError(503);
  });
  const up = async () => 'ok';
  const failTimes = async (breaker: CircuitBreaker, times: number) => {
    for (let i = 0; i < times; i++)
      await breaker.call(down).catch(() => undefined);
  };

  test('starts closed and passes results and errors straight through', async () => {
    const { breaker } = makeBreaker();
    expect(breaker.state).toBe('closed');
    await expect(breaker.call(up)).resolves.toBe('ok');
    const boom = new HttpError(500);
    await expect(
      breaker.call(async () => {
        throw boom;
      }),
    ).rejects.toBe(boom);
    expect(breaker.state).toBe('closed');
  });

  test('opens after failureThreshold consecutive failures', async () => {
    const { breaker } = makeBreaker();
    await failTimes(breaker, 2);
    expect(breaker.state).toBe('closed');
    await failTimes(breaker, 1);
    expect(breaker.state).toBe('open');
  });

  test('a success resets the consecutive failure count', async () => {
    const { breaker } = makeBreaker();
    await failTimes(breaker, 2);
    await breaker.call(up);
    await failTimes(breaker, 2);
    expect(breaker.state).toBe('closed');
  });

  test('while open it rejects fast with CircuitOpenError and does not call fn', async () => {
    const { breaker, advance } = makeBreaker();
    await failTimes(breaker, 3);
    advance(4_000);
    const fn = vi.fn(up);
    const error = await breaker.call(fn).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(CircuitOpenError);
    expect(error).toBeInstanceOf(Error);
    expect((error as CircuitOpenError).name).toBe('CircuitOpenError');
    expect((error as CircuitOpenError).retryAtMs).toBe(10_000);
    expect(fn).not.toHaveBeenCalled();
  });

  test('becomes half-open after resetTimeoutMs; a successful trial closes it', async () => {
    const { breaker, advance } = makeBreaker();
    await failTimes(breaker, 3);
    advance(9_999);
    expect(breaker.state).toBe('open');
    advance(1);
    expect(breaker.state).toBe('half-open');
    await expect(breaker.call(up)).resolves.toBe('ok');
    expect(breaker.state).toBe('closed');
    await failTimes(breaker, 2);
    expect(breaker.state).toBe('closed');
  });

  test('a failed trial re-opens it with a fresh timeout from now', async () => {
    const { breaker, advance } = makeBreaker();
    await failTimes(breaker, 3);
    advance(15_000);
    await expect(breaker.call(down)).rejects.toBeInstanceOf(HttpError);
    expect(breaker.state).toBe('open');
    const error = await breaker.call(up).catch((caught: unknown) => caught);
    expect((error as CircuitOpenError).retryAtMs).toBe(25_000);
    advance(9_999);
    expect(breaker.state).toBe('open');
    advance(1);
    expect(breaker.state).toBe('half-open');
  });

  test('half-open lets only one trial through at a time', async () => {
    const { breaker, advance } = makeBreaker();
    await failTimes(breaker, 3);
    advance(10_000);
    let finish: (value: string) => void = () => undefined;
    const slow = () =>
      new Promise<string>((resolve) => {
        finish = resolve;
      });
    const trial = breaker.call(slow);
    const second = vi.fn(up);
    await expect(breaker.call(second)).rejects.toBeInstanceOf(CircuitOpenError);
    expect(second).not.toHaveBeenCalled();
    finish('recovered');
    await expect(trial).resolves.toBe('recovered');
    expect(breaker.state).toBe('closed');
  });
});
