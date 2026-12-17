# Session 02 · Compiler configuration and basic typing

Day 1 · 10:45–12:15 · [Study notes](NOTES.md)

**Goal:** know what the important `tsconfig.json` settings do, and why this course always runs with `strict` on. Read what TypeScript infers, choose between `any`, `unknown`, `never` and `void`, and type primitives, arrays and tuples.

## By the end you can

- Say what `target`, `module`, `moduleResolution`, `rootDir` / `outDir`, `strict` and `noEmit` each control, and recognise the error when one is wrong
- Predict what TypeScript **infers** for a `const`, a `let`, an array and an array literal, and know when to add an annotation
- Use tuples (`[service: string, latencyMs: number]`) and readonly tuples, and know when an array literal is _not_ a tuple
- Explain why `any` is dangerous, use `unknown` for data you haven't checked, write a function that returns `never`, and recognise a misused `void`
- Switch `strict` on in an existing project and fix what it finds

## The case study

You are on call for `checkout-api`, `inventory-api` and `payments-api` (SLO 99.9% availability, p95 under 300 ms). Today's tool: an **access-log summary** that parses log lines, works out the p95 latency and error rate, and compares them with alert thresholds from a JSON file. It was written with strict mode off, and it shows.

## 1 · Code along with the trainer

The `walkthrough/` files are starters. `STEP` comments tell you what to do, `TODO` comments show the code to type. `TRY` lines are experiments: uncomment one, read what the checker says, then comment it out again.

| Step | File                                                   | Run it                     | Topic                                                                |
| ---- | ------------------------------------------------------ | -------------------------- | -------------------------------------------------------------------- |
| 1    | [01-target-module.ts](walkthrough/01-target-module.ts) | `npm run lab -- 02 walk 1` | What `target` and `module` change in the emitted JavaScript          |
| 2    | [02-inference.ts](walkthrough/02-inference.ts)         | `npm run lab -- 02 walk 2` | Inference, primitives, arrays, tuples, `as const`                    |
| 3    | [03-any-unknown.ts](walkthrough/03-any-unknown.ts)     | `npm run lab -- 02 walk 3` | `any`, `unknown`, `never`, `void`                                    |
| 4    | [04-strict.ts](walkthrough/04-strict.ts)               | `npm run lab -- 02 walk 4` | What `strict` turns on: `noImplicitAny`, `strictNullChecks` and more |

After each step, run `npm run typecheck`. No output means no errors. Before you move on, check that every `TRY` line is commented out again. If you fall behind, the finished code for every step is in [NOTES.md](NOTES.md).

## 2 · Lab 2: resolve the compiler errors, then enable strict mode (pairs, 25 minutes)

You work in [workspace/](workspace/), a small project with its own `tsconfig.json`:

| File              | What it does                                                                | Will you edit it? |
| ----------------- | --------------------------------------------------------------------------- | ----------------- |
| `tsconfig.json`   | Compiler settings. Some are wrong, and strict mode is off                   | Yes               |
| `src/log-line.ts` | `parseLine(line)`: one access-log line → a `LogEntry`, or `null`            | Yes               |
| `src/summary.ts`  | `percentile(values, p)` and `summarize(entries)`                            | Yes               |
| `src/config.ts`   | `fail(message)`, `numberField(data, key)` and `parseThresholds(text)`       | Yes               |
| `src/report.ts`   | `formatReport(summary, thresholds)`: finished                               | No                |
| `src/main.ts`     | Reads `fixtures/access.log` and `fixtures/thresholds.json`, prints a report | No                |

One person drives, one navigates; swap drivers at task 3. Open a terminal **in the workspace folder**:

```sh
cd sessions/02-compiler-basics/workspace
```

**Task 0 · Run it (1 minute).** `npx tsx src/main.ts`. It crashes with `TypeError: match is not iterable`. Keep that in mind: by the end of task 3, the compiler will have pointed at this exact bug.

**Task 1 · Fix the configuration (`tsconfig.json`).** Run `npx tsc` after each change. Read every error to the end: file, line, code, message.

1. The first run reports one error, in `tsconfig.json` itself. Fix the setting it names.
2. The next run shows several errors. One of them (in `src/report.ts`) is caused by the config, not the code: its message names the setting. Set it to `"es2022"`, like the repo.
3. Look at the workspace folder: `tsc` wrote a `dist/` folder, even though there were errors. This workspace is only **checked** by `tsc`; `tsx` runs the sources. Add the setting that tells `tsc` to check without writing files, and delete `dist/`.

**Task 2 · Fix the errors that show with strict off.** Five errors remain, in `src/config.ts` and `src/summary.ts`. Fix each one in the code (never by loosening the config or adding `any`), then run `npx tsc` again. When it prints nothing, run `npx tsx src/main.ts`. Does it work now?

**Task 3 · Enable strict mode** (swap drivers). In `tsconfig.json`, set `"strict": true`. Run `npx tsc` and fix every error. Rules:

- Give every parameter a real type. Some new errors may appear once you do: they were hiding behind `any`.
- `parseLine` returns `null` for a line that doesn't match the format. It must not throw.
- A missing `Map` entry counts as 0.
- In a `catch`, `error` is `unknown`: get the message safely, as in code-along step 4.3.

**Task 4 · Replace `any` with `unknown`.** `JSON.parse` returns `any`, so `parseThresholds` trusts whatever the file contains. Declare `let data: unknown;` instead, read what `tsc` says, and use the finished `numberField` helper to fix it. A bad file must fail with a message that names the field, for example:

```
thresholds: p95Ms must be a number, got "300ms"
thresholds: invalid JSON (Unexpected token 'p', "p95Ms=300" is not valid JSON)
```

**Task 5 · Check.** `npx tsc` prints nothing, then `npx tsx src/main.ts` prints:

```
12 lines: 10 parsed, 2 rejected
requests 10, errors 2, p95 2003 ms
slowest: payments-api 2003 ms
  checkout-api   5
  inventory-api  3
  payments-api   2
p95 2003 ms (limit 300): BREACH
error rate 20.0% (limit 5.0%): BREACH
```

Then go back to the repo root (`cd ../../..`) and run `npm run lab -- 02 test`.

## 3 · Run and check

```sh
npm run lab -- 02 test       # acceptance checks for this session (from the repo root)
npm run typecheck            # whole-repo type check (the workspace has its own config and is excluded)
npm run lint                 # lint
```

The tests read your `workspace/tsconfig.json`, run `tsc` on the workspace, and call your functions with the fixture data.

**You're done when:**

- `npx tsc` in the workspace prints nothing, with `"strict": true`
- `npx tsx src/main.ts` prints the report above
- `npm run lab -- 02 test` shows 16 passed

## Stuck?

- `TS5109 … moduleResolution must be set to 'NodeNext'`? `module` and `moduleResolution` must agree. Look at the value of `module` two lines above.
- `TS2802 … can only be iterated through … with a '--target' of 'es2015' or higher`? The message names the setting. Which JavaScript version is the workspace targeting?
- `TS2534: A function returning 'never' cannot have a reachable end point`? A `never` function must not be able to finish normally. What should `fail` do instead of logging?
- `Type 'void' is not assignable to type 'number[]'`? Which array method returns nothing, and which one returns a new array?
- Two `TS2322` errors on one line of `summarize`? Look at the `Slowest` type: in a tuple, position matters.
- `TS2488: Type 'RegExpMatchArray | null' must have a '[Symbol.iterator]()' method`? The important part is `| null`. What does `match()` return when the line doesn't match, and what should `parseLine` return then?
- `Object is possibly 'undefined'` on `perService.get(...)`? What does `Map.get` return for a key it doesn't have? Which operator gives a default for `undefined`?
- `Argument of type 'string' is not assignable to parameter of type 'number'` appeared after you typed `percentile`? It was always a bug; `any` was hiding it.
- `'data' is of type 'unknown'`? That's the point. Read the value with `numberField(data, 'p95Ms')`.
- A test says `tsc output: expected '…' to be ''`? Run `npx tsc` in the workspace and read the error it prints.

## Extra practice

1. In the workspace `tsconfig.json`, add `"noUncheckedIndexedAccess": true` (the repo uses it; it isn't part of `strict`). Run `npx tsc`: six new errors. Why do `sorted[rank - 1]` and the regex groups in `parseLine` become `… | undefined`? Fix them without `!` (the non-null assertion), then run the tests again.
2. In code-along 1, add a `showEmit` call with `{ target: 'es2022', module: 'commonjs' }`. Which lines change compared with step 1.1, and which stay the same?
3. Change `percentile` in the workspace to return a tuple `[p95Ms: number, sampleSize: number]`. What does the compiler make you change in `summarize`? Change it back afterwards, so the tests still pass.
