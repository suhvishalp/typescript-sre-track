# Module 07 · Testing and observability

Day 2 · 13:00–14:30 · [Study notes](NOTES.md)

**Goal:** prove your automation works with fast, deterministic tests, and make a service observable with JSON logs, Prometheus metrics, health endpoints and an SLO report.

## By the end you can

- Write Vitest tests with arrange–act–assert, `test.each`, `vi.fn` spies and correct async assertions
- Test time-based code with fake timers or an injected clock
- Emit structured JSON logs with levels, child loggers, request ids and redaction
- Explain counter, gauge and histogram, and write the Prometheus text format by hand
- Say when `/healthz` should fail and when `/readyz` should fail
- Compute an error rate and a nearest-rank p95 from access logs, and decide if the SLO was met

## 1 · Code along with the trainer

The `walkthrough/` files are starters. Each one has `STEP` comments that tell you what to type. Type the code with the trainer, save, and run the step. `TRY` lines are experiments: uncomment or change one, read the result, then put it back.

Steps 1 and 2 are test files. `walk` runs them with Vitest. Add `--reporter=verbose` to see one line per test.

| Step | File                                                             | Run it                     | Topic                                                   |
| ---- | ---------------------------------------------------------------- | -------------------------- | ------------------------------------------------------- |
| 1    | [01-vitest-basics.test.ts](walkthrough/01-vitest-basics.test.ts) | `npm run lab -- 07 walk 1` | AAA, `test.each`, `vi.fn`, `await expect(...).rejects`  |
| 2    | [02-fake-timers.test.ts](walkthrough/02-fake-timers.test.ts)     | `npm run lab -- 07 walk 2` | Fake timers, `vi.setSystemTime`, injected clock         |
| 3    | [03-structured-logging.ts](walkthrough/03-structured-logging.ts) | `npm run lab -- 07 walk 3` | JSON log lines, levels, child loggers, redaction        |
| 4    | [04-metrics-health.ts](walkthrough/04-metrics-health.ts)         | `npm run lab -- 07 walk 4` | Counter and gauge text, `/healthz` vs `/readyz`, port 0 |
| 5    | [05-log-processing.ts](walkthrough/05-log-processing.ts)         | `npm run lab -- 07 walk 5` | Error rate, average vs percentile, nearest rank         |

After each step run `npm run typecheck`. It should print nothing (that means green). If you fall behind, the code for every step is in [NOTES.md](NOTES.md).

Step 4 starts a small HTTP server on port 0 (the operating system picks a free port), calls it, and closes it. It exits by itself. To choose the port: `PORT=4071 npm run lab -- 07 walk 4`.

## 2 · Lab (pairs, about 25 minutes)

Work in `src/`. One person drives, one navigates; swap halfway. `src/log.ts` (the log parser) and `src/demo.ts` are given.

1. **`src/slo.ts`.** Implement `percentile(values, p)` using the nearest-rank method: sort a copy ascending and take the value at 1-based rank `ceil(p × n / 100)`. Throw a `RangeError` when `p` is outside (0, 100]. Return `null` for an empty list. Then implement `sloReport(entries, targets)`:
   - errors are responses with status 500 or above (a 4xx is the client's problem)
   - `errorRate = errors / total`, `availability = (total − errors) / total`; with no entries use 0 and 1
   - `p95Ms` is the p95 of `durationMs`; latency is met when `p95Ms < latencyTargetMs` (strictly below)
   - availability is met when `availability >= availabilityTarget`; `met` means both
   - an empty window has `p95Ms: null` and meets the SLO (no traffic burns no budget)
2. **`src/metrics.ts`, counters.** `registry.counter(name, help)` returns `{ inc, get }`.
   - names must match `/^[a-zA-Z_:][a-zA-Z0-9_:]*$/`; a name can be registered once
   - each label set is its own series; `{ a, b }` and `{ b, a }` are the same series (sort label names)
   - `inc(labels = {}, value = 1)`; a negative or non-finite value throws a `RangeError`
   - `render()` prints `# HELP name help`, `# TYPE name counter`, then `name{k="v",...} value` per series, or `name 0` if never incremented
   - escape `\` and newline in help text; escape `\`, `"` and newline in label values
3. **`src/metrics.ts`, histograms.** `registry.histogram(name, help, buckets)` returns `{ observe }`.
   - buckets must be non-empty, finite and strictly increasing, or it throws
   - `render()` prints one `name_bucket{le="<bound>"} <count>` per bucket (**cumulative**: each counts every observation `<=` its bound), then `le="+Inf"`, then `name_sum` and `name_count`
   - metrics render in registration order; every line ends with `\n`; an empty registry renders `''`
4. Run `npm run lab -- 07 demo`. Which services miss the SLO, and why? Post one line in the shared thread.

## 3 · Run and check

```sh
npm run lab -- 07 test       # acceptance checks for this module
npm run lab -- 07 demo       # SLO per service + Prometheus text from fixtures/access.log
npm run lab -- 07 demo path/to/access.log
npm run typecheck            # whole-repo type check
npm run lint
```

**You're done when:**

- `npm run lab -- 07 test` shows 24 passed
- the demo shows `inventory-api` missing the SLO on latency and `payments-api` missing it on availability
- `npm run typecheck` is silent and `npm run lint` shows no problems

## Stuck?

- Run the test and read the first failure: what did it get, what did it expect?
- After task 1 you should see `Tests  10 failed | 14 passed (24)`. The ten failures are all `Registry` tests.
- `expected 1000 to be 999`? Multiply before you divide: `(p * n) / 100`, not `(p / 100) * n`.
- Your sorted durations look strange? `sort()` without a compare function sorts as strings. Use `(a, b) => a - b`.
- The test says your array changed? `sort` changes the array it's called on. Sort a copy: `[...values]`.
- Text matches except at the end? The last line needs a `\n` too.
- Counts like `2, 3, 1` instead of `2, 5, 6`? Buckets are cumulative.

## Extra practice

- Add `gauge(name, help)` to the `Registry` with `set(value)`, `inc()` and `dec()`, rendered with `# TYPE name gauge`. Write two tests for it in a new `gauge.test.ts` next to `lab.test.ts`.
- Write a test for `createLogger` from walkthrough step 3: pass a `sink` that pushes into an array and a fixed `clock`, then assert on `JSON.parse` of each line.
- Change the demo to also print p50 and p99 per service. Which service has the biggest gap between p50 and p99?
