# Session 06 · Foundations workshop and review

Day 2 · 10:45–12:15 · [Study notes](NOTES.md)

**Goal:** pull Sessions 01–05 together. Read long compiler errors calmly and fix them in the right place, choose safe narrowing over type assertions, review TypeScript code against a checklist, check what you remember, and finish with a mini challenge: typed capacity and SLO calculations delivered as a working build.

## By the end you can

- Read a long TypeScript error: the first line says **what** failed, the last line says **why**; fix it where the value is **created**, not where the error is reported
- Spot errors that hide behind other errors (an `any`, a failed import, a wide type) and recompile after every fix
- Explain what `as`, `as unknown as` and `!` do (they change what the checker believes, not the value), and replace them with narrowing: type guards, `in`, `typeof`, `=== undefined` checks
- Use `satisfies` to check a value against a type while keeping its precise type
- Review a pull request with a checklist: `any`, `as`, `!`, `@ts-ignore`, non-exhaustive switches, unvalidated input, wide types
- Model calculation results as unions (`measured` / `no-traffic` / `invalid`) and nullable returns, and build a project with `tsc`

## The case study

You are on call for `checkout-api`, `inventory-api` and `payments-api`: SLO 99.9% availability over 30 days, p95 under 300 ms. Today's tool: a **capacity report** that turns request counts and disk samples into availability, error budget, burn-rate alerts and a disk-full forecast.

## 1 · Code along with the trainer

The `walkthrough/` files are starters. `STEP` comments tell you what to do. `TRY` lines are experiments: uncomment one, see what happens, then comment it out again.

| Step | File                                                         | Run it                     | Topic                                                     |
| ---- | ------------------------------------------------------------ | -------------------------- | --------------------------------------------------------- |
| 1    | [01-error-clinic.ts](walkthrough/01-error-clinic.ts)         | `npm run lab -- 06 walk 1` | Reading and fixing errors; errors that hide behind errors |
| 2    | [02-assert-or-narrow.ts](walkthrough/02-assert-or-narrow.ts) | `npm run lab -- 06 walk 2` | `as`, `!` and `as unknown as` vs type guards; `satisfies` |
| 3    | [03-review-pr.ts](walkthrough/03-review-pr.ts)               | `npm run lab -- 06 walk 3` | Peer review: a green PR with six problems                 |

After each step, run `npm run typecheck`. No output means no errors. If you fall behind, the finished code for every step is in [NOTES.md](NOTES.md).

**On Windows:** set an environment variable with `$env:PAGE_AFTER_MIN='15m'` in PowerShell (not `PAGE_AFTER_MIN=15m npm …`), and clear it afterwards with `Remove-Item Env:PAGE_AFTER_MIN`.

## 2 · Mini challenge: typed capacity and SLO calculations (pairs, about 35 minutes)

You work in [src/capacity.ts](src/capacity.ts). Its **types are finished**: read them first (two minutes), because they are the contract the tests check. The four functions are stubs that compile but return the wrong answer. Use narrowing; the rule for today is **no `as` and no `!`** in your code. One person drives, one navigates; swap after task 2.

1. **`availability(counts)`** returns an `Availability`, a union of three results:

   | Input                                             | Result                                                              |
   | ------------------------------------------------- | ------------------------------------------------------------------- |
   | `{ total: 1_200_000, failed: 600 }`               | `{ kind: 'measured', percent: 99.95 }` (approximately)              |
   | `{ total: 0, failed: 0 }`                         | `{ kind: 'no-traffic' }` (not 0%, and not `NaN`)                    |
   | `{ total: 10, failed: 11 }` or any negative count | `{ kind: 'invalid', reason: '…' }` with a reason a human can act on |

2. **`errorBudget(badMinutes, policy?)`** returns an `ErrorBudget`. The policy defaults to `DEFAULT_POLICY` (99.9% over 30 days), which allows **43.2 bad minutes**: 30 × 24 × 60 × 0.1%. With 12 bad minutes, 31.2 minutes (72.2%) are left. With 51, the budget is −7.8 minutes (−18.1%) and `exhausted` is `true`. A 99.5% policy over 7 days allows 50.4 minutes.
3. **`burnRate(counts, policy?)`** says how fast the last hour is spending the budget: the error rate divided by the error rate the policy allows. Build it on `availability()` and `switch` on its `kind`: pass `no-traffic` and `invalid` through unchanged; for `measured`, `rate = (100 − percent) / (100 − objective)`. 1.5% errors against a 0.1% allowance is a burn rate of **15**: `alert: 'page'` (14.4 or more). 0.7% is 7: `'ticket'` (6 or more). Below that: `'none'`.
4. **`daysUntilFull(sizeGb, samples)`** forecasts from the first and the last sample. A 500 GB disk that went from 300 GB (1 December) to 350 GB (11 December) grows 5 GB a day: full in **30** days. Return `0` if it's already full, and `null` when you can't tell: fewer than two samples, or usage that isn't growing. With `noUncheckedIndexedAccess`, `samples[0]` is `DiskSample | undefined`: let the checker make you handle it.
5. **Submit a working build.** [src/demo.ts](src/demo.ts) prints the capacity report, but a teammate wrote it with the checker switched off. Run it first with `npm run lab -- 06 demo` (tsx runs it anyway; what happens?). Then delete its first two lines and build:

   ```sh
   npx tsc -p sessions/06-foundations-workshop/workspace
   ```

   Fix the three errors with narrowing until the build prints nothing, then run what you built:

   ```sh
   node sessions/06-foundations-workshop/workspace/dist/demo.js
   ```

**Expected report:**

```
capacity report · 30-day window · objective 99.9%
checkout-api   99.950%   budget 31.2 of 43.2 min (72%) · burn 7.0x ticket
inventory-api  99.850%   budget -7.8 of 43.2 min (-18%) EXHAUSTED · burn 15.0x PAGE
payments-api   99.930%   budget 23.2 of 43.2 min (54%) · burn no traffic
disk postgres-data  full in 30.0 days
disk logs           not growing
```

6. **Peer review** (when the trainer calls it). Swap laptops with the next pair and review their `capacity.ts` and `demo.ts` against the checklist in [NOTES.md](NOTES.md) section 5. Leave one `// REVIEW:` comment: the most useful thing you found, or the best idea you'd steal.

## 3 · Run and check

```sh
npm run lab -- 06 test       # acceptance checks for this session (from the repo root)
npm run lab -- 06 demo       # run the report with tsx (no type check)
npx tsc -p sessions/06-foundations-workshop/workspace   # the build: check, then emit to workspace/dist
npm run typecheck            # whole-repo type check
npm run lint                 # lint
```

The tests call your four functions, ask the compiler to confirm that unsafe uses of the results are rejected, build `src/` with `workspace/tsconfig.json` into a temporary folder, and run the built demo.

**You're done when:**

- `npx tsc -p sessions/06-foundations-workshop/workspace` prints nothing and the built demo prints the expected report
- `npm run lab -- 06 test` shows 15 passed
- your code has no `as`, no `!` and no `any`

## Stuck?

- The test says `expected 'no-traffic' to be 'measured'`? That's the stub. Replace the whole body of the function, including the `void` lines.
- `percent` is `NaN` or `Infinity`? Which check have you not done before dividing by `total`?
- `Property 'percent' does not exist on type 'Availability'`? You can only read `percent` once the checker knows the `kind` is `'measured'`. How does Session 04 narrow a discriminated union?
- In `burnRate`, returning the availability result for `'no-traffic'` compiles even though it's a different type. Why? (Think about Session 05: structural typing.)
- The burn rate is 100 times too big or too small? `percent` and `objective` are both percentages (99.9, not 0.999).
- `'first' is possibly 'undefined'`? That's `noUncheckedIndexedAccess` doing its job: compare with `undefined` before you use it.
- `daysUntilFull` returns a number for a flat disk? Division by zero growth gives `Infinity`, not an error. Check the growth before dividing.
- The test says `expected '// eslint-disable-next-line @typescri…' not to match /@ts-nocheck/`? The two lines at the top of `demo.ts` are still there. Delete both.
- The build passes but `the built demo prints the capacity report` fails? Run the built demo yourself and compare with the expected report line by line.

## Extra practice

1. Add a second burn-rate window: `multiWindowAlert(lastHour, lastSixHours)` pages only when **both** windows burn at 14.4 or more, and tickets when both burn at 6 or more. What type should it return?
2. Change `daysUntilFull` to return a union instead of `number | null`: `{ kind: 'full-in'; days: number } | { kind: 'not-growing' } | { kind: 'insufficient-data' }`. Update `demo.ts`. Which call sites did the compiler make you change?
3. Write `isRequestCounts(value: unknown): value is RequestCounts` and use it to read counts from a JSON string such as `'{"total":"1000","failed":2}'`. What should happen with that input?
4. Answer the self-check questions at the end of [NOTES.md](NOTES.md) without looking at the answers.
