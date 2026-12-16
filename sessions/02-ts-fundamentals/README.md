# Module 02 · TypeScript Fundamentals

Day 1 · 10:45–12:15 · [Study notes](NOTES.md)

**Goal:** write type-safe automation code: validate a JSON monitoring config that arrives as `unknown`, and route check results to alerts so the compiler tells you when a case is missing.

## By the end you can

- Read the repo's strict `tsconfig.json` and say what `tsc`, `tsx` and Node each do
- Annotate function parameters and returns, and let the checker infer the rest
- Describe config objects with interfaces, optional and `readonly` properties
- Model states as literal unions and results as discriminated unions, and narrow them
- Use `never` so a forgotten case is a compile error
- Treat outside data as `unknown` and narrow it with type guards
- Use generics (`Result<T, E>`) and the utility types `Partial`, `Pick` and `Record`

## 1 · Code along with the trainer

The `walkthrough/` files are starters. Each one has `STEP` comments that tell you what to type. Type the code with the trainer, save, and run the step. `TRY` lines are experiments: uncomment one, run `npm run typecheck`, read the error, then comment it out again. Hover every name: the tooltip shows what the checker believes.

| Step | File                                                             | Run it                     | Topic                                                    |
| ---- | ---------------------------------------------------------------- | -------------------------- | -------------------------------------------------------- |
| 1    | [01-annotations-config.ts](walkthrough/01-annotations-config.ts) | `npm run lab -- 02 walk 1` | Inference vs annotations, interfaces, optional, readonly |
| 2    | [02-unions-narrowing.ts](walkthrough/02-unions-narrowing.ts)     | `npm run lab -- 02 walk 2` | Literal and discriminated unions, narrowing, `never`     |
| 3    | [03-unknown-guards.ts](walkthrough/03-unknown-guards.ts)         | `npm run lab -- 02 walk 3` | `any` vs `unknown`, type guards, safe parsing            |
| 4    | [04-generics-utility.ts](walkthrough/04-generics-utility.ts)     | `npm run lab -- 02 walk 4` | Generics, `Result<T, E>`, `Partial`, `Pick`, `Record`    |

After each step run `npm run typecheck`. It should print nothing after the header lines (that means green). `npm run lab` uses `tsx`, which does **not** check types, so a step can run and still have type errors. If you fall behind, the code for every step is in [NOTES.md](NOTES.md).

## 2 · Lab (pairs, about 25 minutes)

One person drives, one navigates; swap halfway. The exact error and alert messages are in the comments in `src/config.ts` and `src/alerts.ts`. The tests check them word for word.

1. In `src/config.ts`, implement `parseMonitorConfig(input: unknown)`. Each target needs a non-empty unique `name`, an `http`/`https` `url`, a positive integer `intervalSeconds` and a positive integer `timeoutMs` that is less than `intervalSeconds * 1000`. Collect **all** errors, in target order. On success, return only the four known fields of each target. No `as` casts on the input: narrow it with type guards.
2. In `src/alerts.ts`, implement `alertFor(result)` with a `switch` on `result.kind` that ends with `default: return assertNever(result);`. Latency below 300 ms is fine; 300 ms or more is a warning.
3. Prove the `switch` is exhaustive: add `| { kind: 'maintenance'; service: string }` to `CheckResult`, run `npm run typecheck`, read the error, then remove it.

## 3 · Run and check

```sh
npm run lab -- 02 demo       # validates fixtures/monitor.json and monitor-broken.json, prints alerts
npm run lab -- 02 test       # acceptance checks for this module
npm run typecheck            # whole-repo type check
npm run lint
```

**You're done when:**

- the demo prints `monitor.json: ok, 3 targets` and `monitor-broken.json: 5 errors`, and the alerts read `[none   ]`, `[warning]`, `[warning]`, `[page   ]`, `[page   ]`
- `npm run lab -- 02 test` shows 18 passed
- `npm run typecheck` and `npm run lint` are silent

## Stuck?

- Read the first failing test: which input, which message?
- Order the checks: the whole config, then `targets`, then each target. Top-level problems stop early; per-target problems are collected.
- `'x' is of type 'unknown'`? Narrow first. Reuse `isRecord` from code-along 3.
- `typeof NaN === 'number'`. Use `Number.isInteger(value) && value > 0`.
- Getting an extra "must be less than" error? Only compare timeout and interval when both are already valid.
- `new URL('localhost:4020/x')` does not throw, but its `protocol` is not `http:`. Check the protocol.

## Extra practice

- Let the config have an optional top-level `defaults` object (`Partial` of the timing fields) that fills in a target's missing `intervalSeconds` or `timeoutMs`.
- Count the demo's alerts into a `Record<Severity, number>`. What does the checker say if you leave out `'none'`?
