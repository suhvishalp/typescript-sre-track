/**
 * Module 06 · Demo: retry a flaky dependency, then protect a dead one with a breaker.
 *
 *   npm run lab -- 06 demo
 *
 * Deterministic: a seeded random and a fake clock, so the output is the same every run.
 * The retry sleeps are real but short (tens of milliseconds).
 */
import { setTimeout as delay } from 'node:timers/promises';
import { CircuitBreaker, CircuitOpenError } from './breaker.js';
import { retry, type RetryOptions } from './retry.js';

class HttpError extends Error {
  constructor(
    readonly service: string,
    readonly status: number,
  ) {
    super(`${service} answered HTTP ${status}`);
  }
}

// 5xx and 429 are worth retrying; other 4xx are our fault; TypeError is fetch's network failure.
function isRetryable(error: unknown): boolean {
  if (error instanceof HttpError)
    return error.status === 429 || error.status >= 500;
  return error instanceof TypeError;
}

// A tiny seeded generator (mulberry32) so the jitter is the same on every run.
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const options: RetryOptions = {
  retries: 3,
  baseDelayMs: 20,
  maxDelayMs: 100,
  isRetryable,
  random: seededRandom(42),
  sleep: async (ms) => {
    console.log(`  backoff ${ms} ms`);
    await delay(ms);
  },
};

async function attempt(label: string, fn: () => Promise<string>) {
  try {
    console.log(`${label}: ${await fn()}`);
  } catch (error) {
    console.log(`${label}: gave up -> ${String(error)}`);
  }
}

console.log('1) inventory-api fails twice with 503, then recovers');
const answers = [503, 503, 200];
await attempt('inventory-api', () =>
  retry(async (n) => {
    const status = answers[n - 1] ?? 200;
    console.log(`  attempt ${n}: HTTP ${status}`);
    if (status !== 200) throw new HttpError('inventory-api', status);
    return 'stock levels fetched';
  }, options),
);

console.log('2) checkout-api answers 404: not retryable, one attempt only');
await attempt('checkout-api', () =>
  retry(async (n) => {
    console.log(`  attempt ${n}: HTTP 404`);
    throw new HttpError('checkout-api', 404);
  }, options),
);

console.log('3) payments-api is down: 4 attempts, then the last error');
await attempt('payments-api', () =>
  retry(async (n) => {
    console.log(`  attempt ${n}: HTTP 503`);
    throw new HttpError('payments-api', 503);
  }, options),
);

console.log('4) a breaker in front of payments-api (fake clock)');
let clock = 0;
const breaker = new CircuitBreaker({
  failureThreshold: 3,
  resetTimeoutMs: 30_000,
  now: () => clock,
});
let paymentsUp = false;
let reached = 0;
const charge = async () => {
  reached += 1;
  if (!paymentsUp) throw new HttpError('payments-api', 503);
  return 'charged';
};
for (const at of [0, 1_000, 2_000, 3_000, 4_000, 31_000, 32_000, 70_000]) {
  clock = at;
  if (at === 70_000) paymentsUp = true;
  try {
    const result = await breaker.call(charge);
    console.log(
      `  t=${at / 1000}s ${result.padEnd(28)} state=${breaker.state}`,
    );
  } catch (error) {
    const what =
      error instanceof CircuitOpenError
        ? 'rejected fast (circuit open)'
        : 'failed: HTTP 503';
    console.log(`  t=${at / 1000}s ${what.padEnd(28)} state=${breaker.state}`);
  }
}
console.log(`  payments-api was really called ${reached} times out of 8`);
