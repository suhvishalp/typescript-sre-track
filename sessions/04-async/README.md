# Module 04 · Asynchronous programming

Day 1 · 14:45–16:15 · [Study notes](NOTES.md)

**Goal:** wait for many things at once, safely. Start independent work together, put a deadline on every call, cap how many run at the same time, and never let one failure stop the whole run. Then build a fleet health sweep.

## By the end you can

- Turn a callback API into a promise, and use `async`/`await` with `try`/`catch`
- Predict the order of sync code, `process.nextTick`, promise callbacks and timers, and explain event loop lag
- Choose between a sequential `for … await`, `Promise.all`, `Promise.allSettled`, `Promise.race` and `Promise.any`
- Explain why an unhandled rejection crashes Node, and cancel work with `AbortController` and `AbortSignal.timeout`
- Cap concurrency with a worker pool, and read pages or lines with `for await`

## 1 · Code along with the trainer

The `walkthrough/` files are starters. Each one has `STEP` comments that tell you what to type. Type the code with the trainer, save, and run the step. `TRY` lines are experiments: uncomment one, read the error, then comment it out again. Each starter ends with a `void …` line that keeps lint quiet until you use those names; leave it in.

| Step | File                                                             | Run it                     | Topic                                                      |
| ---- | ---------------------------------------------------------------- | -------------------------- | ---------------------------------------------------------- |
| 1    | [01-callbacks-to-await.ts](walkthrough/01-callbacks-to-await.ts) | `npm run lab -- 04 walk 1` | Callbacks, promises, `async`/`await`, the event loop       |
| 2    | [02-parallel.ts](walkthrough/02-parallel.ts)                     | `npm run lab -- 04 walk 2` | Sequential vs parallel; `all`, `allSettled`, `race`, `any` |
| 3    | [03-errors-and-cancel.ts](walkthrough/03-errors-and-cancel.ts)   | `npm run lab -- 04 walk 3` | Error propagation, unhandled rejections, `AbortSignal`     |
| 4    | [04-pool-and-iteration.ts](walkthrough/04-pool-and-iteration.ts) | `npm run lab -- 04 walk 4` | Worker pool, async generators, `readline` with `for await` |

Nothing here touches the network: every "check" is a timer. Timings are rounded, and yours may differ by a few milliseconds. After each step run `npm run typecheck`. It should print nothing (that means green). If you fall behind, the code for every step is in [NOTES.md](NOTES.md).

## 2 · Lab (pairs, about 25 minutes)

Work in `src/check-all.ts`. One person drives, one navigates; swap halfway. The types (`Target`, `CheckResult`, `Check<T>`, `CheckAllOptions`) are given. Write the body of:

```ts
checkAll(targets, check, { concurrency, timeoutMs }): Promise<CheckResult[]>
```

1. **Options and the pool**
   - `concurrency` and `timeoutMs` must be positive integers. Otherwise reject with a `RangeError`.
   - Never run more than `concurrency` checks at the same time. Start the next one as soon as any check finishes (a pool, not batches).
   - Return exactly one result per target, **in input order**, whatever order they finish in. No targets → `[]`.
2. **A deadline per check**
   - Give each check its own `AbortController` and pass its `signal` to `check(target, signal)`.
   - If the check is still running after `timeoutMs`: abort the signal and report `{ target, status: 'timeout', timeoutMs }`. Don't wait for the check to finish.
   - Always clear your timer.
3. **Outcomes**
   - The check resolves → `{ target, status: 'up', latencyMs }` (whole milliseconds).
   - The check rejects or throws → `{ target, status: 'down', reason }`: the error's `message`, or `String(error)` if it isn't an `Error`.
   - One failure never stops the other checks.

`target` in each result is the target's `name`.

## 3 · Run and check

```sh
npm run lab -- 04 demo          # sweep fixtures/targets.json: concurrency 2, timeout 250 ms
npm run lab -- 04 demo 6 100    # concurrency 6, timeout 100 ms: what changes?
npm run lab -- 04 test          # acceptance checks for this module
npm run typecheck               # whole-repo type check
npm run lint                    # lint
```

The demo exits with code 1 when any target isn't up, the way a cron job or monitoring agent would read it.

**You're done when:**

- the demo shows `peak in flight: 2`, `payments-api` as `down` with `503 Service Unavailable`, `checkout-api-canary` as `timeout`, and real latencies for the others
- `npm run lab -- 04 test` shows 11 passed
- `npm run typecheck` is silent and `npm run lint` is clean

## Stuck?

- `expected 10 to be 3` for max in flight? `targets.map(...)` starts every check at once. Start a few workers instead.
- Results in the wrong order? Keep a shared `next` index. Each worker does `const index = next++` and writes `results[index]`.
- The timeout test waits about 2 seconds and fails? Nothing stopped the slow check. Race it against a timer, as in code-along step 2.4.
- The signal isn't aborted? `race` only stops _waiting_. Call `controller.abort()` when the timer fires, as in step 3.4.
- Your run doesn't exit straight away at the end? A timer is still pending. Clear it in a `finally`.

## Extra practice

Add an optional `signal?: AbortSignal` to `CheckAllOptions`, so an outer `AbortController` (for example one wired to Ctrl+C) can cancel the whole sweep. Combine it with each check's deadline using `AbortSignal.any`. Decide what the result should be for targets whose check never started, and write a test for it.
