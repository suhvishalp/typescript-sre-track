# Module 06 · Reliability engineering

Day 2 · 10:45–12:15 · [Study notes](NOTES.md)

**Goal:** write a `retry` with exponential backoff and full jitter, and a circuit breaker, and test both without ever waiting.

## By the end you can

- Classify a failure as retryable (5xx, 429, network, timeout) or not (other 4xx)
- Put a timeout on every call with `AbortSignal.timeout`, and combine it with a shutdown signal
- Explain exponential backoff, full jitter, a delay cap and a retry budget, and honour `Retry-After`
- Make a retried POST safe with an idempotency key
- Describe a circuit breaker's closed, open and half-open states, plus bulkheads and fallbacks
- Inject the clock, the sleep and the random source so reliability code is deterministic

## 1 · Code along with the trainer

The `walkthrough/` files are starters. Each one has `STEP` comments that tell you what to type. Type the code with the trainer, save, and run the step. `TRY` lines are experiments: uncomment one, read the error, then comment it out again. Nothing needs a server.

| Step | File                                                                       | Run it                     | Topic                                                         |
| ---- | -------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------- |
| 1    | [01-classify-and-timeout.ts](walkthrough/01-classify-and-timeout.ts)       | `npm run lab -- 06 walk 1` | Retry or not; `AbortSignal.timeout` and `AbortSignal.any`     |
| 2    | [02-backoff-and-budget.ts](walkthrough/02-backoff-and-budget.ts)           | `npm run lab -- 06 walk 2` | Exponential backoff, cap, jitter, `Retry-After`, retry budget |
| 3    | [03-idempotency.ts](walkthrough/03-idempotency.ts)                         | `npm run lab -- 06 walk 3` | Double charges and idempotency keys                           |
| 4    | [04-clock-bulkhead-fallback.ts](walkthrough/04-clock-bulkhead-fallback.ts) | `npm run lab -- 06 walk 4` | Injected clock and sleep, bulkheads, fallbacks                |

After each step run `npm run typecheck`. It should print nothing (that means green). If you fall behind, the code for every step is in [NOTES.md](NOTES.md).

## 2 · Lab (pairs, about 25 minutes)

Work in `src/retry.ts` and `src/breaker.ts`. The types and `CircuitOpenError` are done. One person drives, one navigates; swap halfway.

1. **TODO 1 — `backoffDelay(attempt, baseDelayMs, maxDelayMs, random)`.** The ceiling is `min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1))`. Return `Math.floor(random() * ceiling)`.
2. **TODO 2 and 3 — `retry(fn, options)`.** Throw a `RangeError` unless `retries` is a whole number `>= 0`. Call `fn(attempt)` with attempt 1, 2, 3, … Return the first success. On failure, rethrow the original error if `isRetryable(error)` is false or this was the last allowed attempt (`retries` extra attempts after the first). Otherwise `await sleep(backoffDelay(...))` and try again. Use only the injected `sleep` and `random`.
3. **TODO 4–6 — `CircuitBreaker`.**
   - `state`: `'closed'` until it opens; `'open'` until `resetTimeoutMs` has passed since it opened (ask `now()`); then `'half-open'`.
   - `call(fn)`: when open, or half-open with a trial already running, throw `new CircuitOpenError(openedAt + resetTimeoutMs)` **without calling `fn`**. A success closes the circuit and resets the failure count. A failure counts; `failureThreshold` consecutive failures open the circuit. A failed half-open trial re-opens it at once with a fresh timer. Always rethrow the original error.
4. Run the demo and read the breaker timeline.

## 3 · Run and check

```sh
npm run lab -- 06 demo       # retry a flaky dependency, then a breaker with a fake clock
npm run lab -- 06 test       # acceptance checks for this module
npm run typecheck            # whole-repo type check
```

**You're done when:**

- `npm run lab -- 06 test` shows 24 passed
- the demo's first block ends with `inventory-api: stock levels fetched`
- the demo's last line is `payments-api was really called 5 times out of 8`
- `npm run typecheck` is silent

The tests are fully deterministic: a fake `sleep` records delays instead of waiting, `random` returns fixed numbers, and the breaker's clock is a variable the test moves forward.

## Stuck?

- Read the first failing `expect`: what did it get, and what did it expect?
- With `retries: 3`, `fn` may run 4 times. Gave up one attempt early? Check your `>` vs `>=`.
- Delays like `99.9`? Round down with `Math.floor`.
- Tests slow or delays different every run? You used `setTimeout` or `Math.random`. Use `options.sleep` and `options.random`.
- The `isRetryable` test sees `[]`? You never asked `isRetryable` about the error.
- Breaker never says `'half-open'`? Don't store it. Compute it in the getter from when it opened and `now()`.
- Two calls get through in half-open? Keep a "trial in flight" flag and clear it in `finally`.

## Extra practice

Add an optional `retryAfterMs?: (error: unknown) => number | undefined` to `RetryOptions`. When it returns a number, sleep for `Math.min(thatNumber, maxDelayMs)` instead of the backoff delay. Write one test with a fake 429 error that carries `retryAfterMs: 250`. Then decide: should `retry` ever retry a `CircuitOpenError`? Write one sentence explaining why.
