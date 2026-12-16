# Module 01 · JavaScript Fundamentals

Day 1 · 09:00–10:30 · [Study notes](NOTES.md)

**Goal:** understand how JavaScript treats the strings your tools read, and parse an access log strictly enough to trust the numbers.

## By the end you can

- Predict `==` vs `===`, `Number` vs `parseInt`, and why `Number('') === 0`
- Default config values with `??` instead of `||`, so a real `0` survives
- Use destructuring, spread and closures, and know that spread copies one level deep
- Import from an ES module, parse JSON, and catch, wrap and rethrow errors
- Predict the order of synchronous code, promise callbacks and timers, and explain why a busy loop stalls a service

## The case study

You are on call for three services: `checkout-api`, `inventory-api` and `payments-api`. The SLO is 99.9% availability and p95 latency under 300 ms. Every module adds a tool to your on-call toolkit. Today: the access log parser.

```
2026-12-16T09:00:01.120Z checkout-api GET /cart 200 123ms req-7f3a
```

Fields: ISO timestamp, service, method, path, status, duration with `ms`, request id.

## 0 · Readiness check

```sh
node -v                # v24.x
npm run typecheck      # prints only the "> ..." header lines: green
npm run lint           # same: clean
```

If one of these fails, tell the trainer and pair with a neighbour for now.

## 1 · Code along with the trainer

The `walkthrough/` files are starters. Each one has `STEP` comments that tell you what to type. Type the code with the trainer, save, and run the step. `TRY` lines are experiments: uncomment one, predict what it prints, run it, then comment it out again. Today's files are plain JavaScript (`.mjs`), run directly by Node.

| Step | File                                                                 | Run it                     | Topic                                                            |
| ---- | -------------------------------------------------------------------- | -------------------------- | ---------------------------------------------------------------- |
| 1    | [01-values.mjs](walkthrough/01-values.mjs)                           | `npm run lab -- 01 walk 1` | `==` vs `===`, `Number` vs `parseInt`, `??` vs `\|\|`            |
| 2    | [02-objects-functions.mjs](walkthrough/02-objects-functions.mjs)     | `npm run lab -- 01 walk 2` | Destructuring, spread, array methods, closures                   |
| 3    | [03-modules-errors-json.mjs](walkthrough/03-modules-errors-json.mjs) | `npm run lab -- 01 walk 3` | ES modules, JSON, `try`/`catch`/`finally`, errors with a `cause` |
| 4    | [04-event-loop.mjs](walkthrough/04-event-loop.mjs)                   | `npm run lab -- 01 walk 4` | Sync, microtasks, timers; blocking the loop                      |

After each step run `npm run lint`. It should print nothing after the header lines. If you fall behind, the code for every step is in [NOTES.md](NOTES.md).

## 2 · Lab (pairs, about 25 minutes)

Work in `src/log-line.ts`. One person drives, one navigates; swap halfway. The types are written for you; the work is plain JavaScript.

1. Implement `parseLogLine(line)`. Return a `LogEntry` with `status` and `durationMs` as numbers, or `null` for any malformed line:
   - trim the line, split on runs of whitespace, and require exactly 7 fields
   - the timestamp looks like `2026-12-16T09:00:01.120Z` and `Date.parse` accepts it
   - the method is uppercase letters; the path starts with `/`
   - the status is exactly 3 digits, from 100 to 599
   - the duration is digits followed by `ms`. `0ms` is valid. `12.5ms`, `-5ms`, `ms` and `123` are not
2. Implement `summarize(entries)`: `total`, a count per status class (`2xx`, `3xx`, `4xx`, `5xx`, all four keys always present) and a count per service.
3. Run the demo. Read the two rejected lines. Decide with your partner: should a monitoring pipeline drop such lines, count them, or alert on them?

Type hint: after you have checked `fields.length === 7`, TypeScript still thinks each item might be `undefined`. Tell it what you know:

```ts
const [timestamp, service, method, path, statusText, durationText, requestId] =
  fields as [string, string, string, string, string, string, string];
```

## 3 · Run and check

```sh
npm run lab -- 01 demo       # parses fixtures/access.log and prints a summary
npm run lab -- 01 test       # acceptance checks for this module
npm run typecheck            # whole-repo type check
npm run lint
```

**You're done when:**

- the demo prints `parsed 10 lines, rejected 2` and the summary shows `byStatusClass: { '2xx': 5, '3xx': 1, '4xx': 2, '5xx': 2 }`
- `npm run lab -- 01 test` shows 21 passed
- `npm run typecheck` and `npm run lint` are silent

## Stuck?

- Read the first failing test: what did it get, what did it expect? Is it the parser or the summary?
- Write each rule as an anchored regex (`^…$`) and test the text before you call `Number`.
- `0ms` rejected? You used a truthiness check. Zero is falsy. Compare explicitly.
- `NaN` in a count? `undefined + 1` is `NaN`. Start a missing counter with `?? 0`.
- `Windows line ending` test fails? `trim()` before you split.

## Extra practice

- Add `p95(entries)`: sort the durations and take the nearest-rank value (`Math.ceil(0.95 * n) - 1` as the index). What is the p95 of the fixture? Does it meet the 300 ms SLO?
- Make the demo read the log path from `process.argv[2]`, falling back to the fixture with `??`.
