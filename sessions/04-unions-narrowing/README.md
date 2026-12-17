# Session 04 · Union types and safe narrowing

Day 1 · 14:45–16:15 · [Study notes](NOTES.md)

**Goal:** describe values that can be one of several things, and let the compiler prove you've handled each one. Model check results and incident events as discriminated unions, narrow them safely with `typeof`, `instanceof`, `in` and your own type predicates, and stop `null` and `undefined` from sneaking through.

## By the end you can

- Write **literal types** and **unions** (`'critical' | 'major' | 'minor'`, `number | string`) and **intersections** (`Incident & { escalatedTo: string }`)
- **Narrow** a union with `typeof`, `instanceof`, `in` and `===`, and say what type a value has on each line
- Model states and events as **discriminated unions**, switch on the discriminant, and make a forgotten case a compile error with `assertNever`
- Write a **custom type predicate** (`value is HealthCheck`) that turns `unknown` input into a typed value
- Guard against `null` and `undefined` with checks, `?.` and `??`, and explain why `||` is wrong for a latency of 0 ms and why `!` is a smell

## The case study

You are on call for `checkout-api`, `inventory-api` and `payments-api` (SLO 99.9% availability, p95 under 300 ms). Today's tool: the logic that turns raw health checks into alerts (page, ticket or nothing), and an incident state machine that refuses impossible transitions without throwing.

## 1 · Code along with the trainer

The `walkthrough/` files are starters. `STEP` comments say what each part teaches. **`TODO (type it)`** blocks are the TypeScript features: type them yourself. **`TODO (uncomment)`** blocks are data and output: select the lines and press Ctrl+/ (Cmd+/ on Mac). `TRY` lines are experiments: uncomment one, see what happens, then comment it out again.

| Step | File                                                                 | Run it                     | Topic                                                                       |
| ---- | -------------------------------------------------------------------- | -------------------------- | --------------------------------------------------------------------------- |
| 1    | [01-unions-and-checks.ts](walkthrough/01-unions-and-checks.ts)       | `npm run lab -- 04 walk 1` | Literal types, unions, intersections; narrowing with typeof, instanceof, in |
| 2    | [02-discriminated-unions.ts](walkthrough/02-discriminated-unions.ts) | `npm run lab -- 04 walk 2` | Discriminated unions, exhaustive `switch`, `assertNever`                    |
| 3    | [03-type-predicates.ts](walkthrough/03-type-predicates.ts)           | `npm run lab -- 04 walk 3` | Custom type predicates for `unknown` input; assertion functions             |
| 4    | [04-null-guards.ts](walkthrough/04-null-guards.ts)                   | `npm run lab -- 04 walk 4` | Optional fields, `?.`, `??` vs `\|\|`, the non-null assertion `!`           |

After each step, run `npm run typecheck`. No output means no errors. If you fall behind, the finished code for every step is in [NOTES.md](NOTES.md).

## 2 · Lab 4: check and incident status logic with discriminated unions (pairs, about 25 minutes)

You work in [src/](src/). [`types.ts`](src/types.ts) is finished (`HealthCheck`, `Incident`, `Severity`, `IncidentStatus`); read it first. [`checks.ts`](src/checks.ts) and [`incident.ts`](src/incident.ts) compile, but their types are "bags of optionals" and their functions are stubs. Each `TODO n` comment says exactly what to do. One person drives, one navigates; **swap drivers after task 2**.

Run the tests after every task: `npm run lab -- 04 test`. Run `npm run typecheck` often.

### Task 1 · Model check results (`checks.ts`, TODO 1–3)

1. **TODO 1.** Replace the `CheckResult` bag of optionals with a discriminated union of four variants. Each has a literal `kind`, a `service: string`, and only its own fields:

   | `kind`      | Fields               |
   | ----------- | -------------------- |
   | `'ok'`      | `latencyMs`          |
   | `'slow'`    | `latencyMs`, `sloMs` |
   | `'down'`    | `status`             |
   | `'timeout'` | `afterMs`            |

2. **TODO 2.** Fix `assertNever` so it accepts only `never`.
3. **TODO 3.** Write `classify(check, sloMs)`. Check in this order:

   | Input                                                                 | Result                                                                             |
   | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
   | `{ service: 'payments-api', status: 0, latencyMs: 5000 }`             | `{ kind: 'timeout', service: 'payments-api', afterMs: 5000 }`                      |
   | `{ service: 'payments-api', status: 503, latencyMs: 87 }`             | `{ kind: 'down', service: 'payments-api', status: 503 }`                           |
   | `{ service: 'inventory-api', status: 200, latencyMs: 412 }` (SLO 300) | `{ kind: 'slow', service: 'inventory-api', latencyMs: 412, sloMs: 300 }`           |
   | `{ service: 'checkout-api', status: 200, latencyMs: 300 }` (SLO 300)  | `{ kind: 'ok', service: 'checkout-api', latencyMs: 300 }` (at the SLO is still ok) |

After task 1: **6 passed**.

### Task 2 · Route results to alerts (`checks.ts`, TODO 4)

Write `route(result)` with a `switch (result.kind)` that ends in `default: return assertNever(result);`. `AlertAction` is already written; use it as a model.

| Result                                      | Alert                                                                                            |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `down`, status 503                          | `{ action: 'page', severity: 'critical', summary: 'payments-api is down (HTTP 503)' }`           |
| `timeout`, afterMs 5000                     | `{ action: 'page', severity: 'critical', summary: 'payments-api timed out after 5000 ms' }`      |
| `slow`, 412 ms, SLO 300                     | `{ action: 'ticket', severity: 'minor', summary: 'inventory-api is slow: 412 ms (SLO 300 ms)' }` |
| `slow`, 730 ms, SLO 300 (more than 2 × SLO) | the same, with `severity: 'major'`                                                               |
| `ok`                                        | `{ action: 'none' }`                                                                             |

After task 2: **8 passed**. Swap drivers.

### Task 3 · The incident state machine (`incident.ts`, TODO 5–6)

1. **TODO 5.** Replace the `IncidentEvent` bag with a discriminated union on `type`. Every event has `at: string`. `acknowledge` also has `assignee: string`; `resolve` also has `resolution: string`; `mitigate` and `reopen` have nothing else.
2. **TODO 6.** Write `transition(incident, event)`. Uncomment the `assertNever` import and `switch (event.type)`:

   | Event         | Allowed from                  | New status     | Also sets               |
   | ------------- | ----------------------------- | -------------- | ----------------------- |
   | `acknowledge` | `open`                        | `acknowledged` | `assignee`              |
   | `mitigate`    | `acknowledged`                | `mitigated`    |                         |
   | `resolve`     | `acknowledged` or `mitigated` | `resolved`     | `resolution`            |
   | `reopen`      | `resolved`                    | `open`         | `resolution: undefined` |

   Every accepted event sets `updatedAt` to `event.at` and returns `{ ok: true, incident: <a new object> }`; never change the incident you were given. Anything else returns `{ ok: false, error: 'cannot mitigate an incident that is open' }` (with the real event type and status) instead of throwing.

After task 3: **13 passed**.

### Task 4 · Accept only real health checks (`checks.ts`, TODO 7–8)

1. **TODO 7.** Write `isHealthCheck(value: unknown): value is HealthCheck`. True only for a non-null object with `service: string`, `status: number` and `latencyMs: number`. `isHealthCheck(null)`, `isHealthCheck({})` and `isHealthCheck({ service: 'checkout-api', status: '200', latencyMs: 123 })` are all `false`.
2. **TODO 8.** Write `readChecks(json)`. Parse into a variable of type `unknown`; throw `new Error('expected a JSON array of health checks')` if it isn't an array; keep the entries that pass `isHealthCheck` and count the rest. For `[valid, { status: '200' }, null, valid]` it returns `{ checks: [valid, valid], rejected: 2 }`.

### See it work

```sh
npm run lab -- 04 demo
```

When everything is done it prints:

```
checks: 5 valid, 2 rejected
checkout-api   ok       none
inventory-api  slow     ticket  minor: inventory-api is slow: 412 ms (SLO 300 ms)
inventory-api  slow     ticket  major: inventory-api is slow: 730 ms (SLO 300 ms)
payments-api   down     page    critical: payments-api is down (HTTP 503)
payments-api   timeout  page    critical: payments-api timed out after 5000 ms

INC-1001 starts open
mitigate    REFUSED: cannot mitigate an incident that is open
acknowledge -> acknowledged assignee: alice
mitigate    -> mitigated    assignee: alice
resolve     -> resolved     assignee: alice
resolution: rolled back release 2026.12.16-1
```

## 3 · Run and check

```sh
npm run lab -- 04 test       # acceptance checks for this session (from the repo root)
npm run lab -- 04 demo       # the demo above
npm run typecheck            # whole-repo type check
npm run lint                 # lint
```

Some tests type-check small snippets of code against your types. They prove that wrong code is **rejected**: reading `latencyMs` before checking `kind`, a `switch` that forgets a case, an `acknowledge` event without an assignee.

**You're done when:**

- `npm run lab -- 04 test` shows 15 passed
- `npm run typecheck` prints nothing
- the demo prints the output above

## Stuck?

- `'result.latencyMs' is possibly 'undefined'` inside `route`? `CheckResult` is still the bag of optionals. Do TODO 1 first: once each variant has its own fields, narrowing on `kind` makes them definitely there.
- `Argument of type '{ kind: "ok"; … }' is not assignable to parameter of type 'never'`? Read the type in the message: that's the variant your `switch` doesn't handle yet.
- `Cannot find name 'assertNever'` in `incident.ts`? Uncomment the import at the top of the file.
- `Type 'string' is not assignable to type 'IncidentStatus'` on an object you built in a `const`? A `const` object's properties are widened to `string`. Build the object inside the `return`, where the expected type is known, or annotate the variable as `Incident`.
- The "input untouched" test fails? You changed `incident.status = …`. Return a new object with spread: `{ ...incident, status: 'acknowledged', … }`.
- `isHealthCheck(null)` returns `true`? `typeof null` is `'object'`. Check `value === null` too.
- `Property 'service' does not exist on type 'object'`? Check `'service' in value` before reading `value.service`.
- The error message test fails on the text? Compare with `cannot <event type> an incident that is <status>`, word for word.

## Extra practice

1. **A new kind.** Add `{ kind: 'degraded'; service: string; errorRate: number }` to `CheckResult`. Run `npm run typecheck`: which function does the compiler send you to? Route `degraded` to a `minor` ticket. (Undo it before running the tests, or the `assertNever` test will fail.)
2. **Who's on it?** Write `owner(incident: Incident): string` that returns the assignee, or `'unassigned'` when there is none. Should an assignee of `''` count as unassigned? Which of `??` and `||` gives which answer?
3. **A predicate for events.** Write `isIncidentEvent(value: unknown): value is IncidentEvent` so a webhook body can be turned into an event safely. Check `type` first, then the fields that type needs.
4. **Errors as a union.** Change `TransitionResult`'s error from `string` to `{ code: 'invalid-transition'; from: IncidentStatus; event: string } | { code: 'missing-assignee' }`, and refuse an `acknowledge` whose assignee is `''`.
