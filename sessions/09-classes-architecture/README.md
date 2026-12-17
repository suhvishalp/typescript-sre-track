# Session 09 · Classes and application architecture

Day 3 · 09:00–10:30 · [Study notes](NOTES.md)

**Goal:** use classes to put boundaries in a program. Decide who may touch each piece of state, share behaviour with an abstract class, make a class depend on interfaces it receives through its constructor, compose small objects instead of building deep inheritance trees, and give a module a deliberate public API.

## By the end you can

- Use the access modifiers `public`, `private`, `protected` and `readonly`, and explain the difference between TypeScript `private` (checked at compile time only) and JavaScript `#private` (enforced at runtime)
- Write an `abstract` class with abstract members and a shared "template" method, and subclasses that `extend` it
- Explain `implements` vs `extends`: one checks a class against a contract, the other inherits code
- Inject dependencies through the constructor with parameter properties (`constructor(private readonly clock: Clock)`), and replace them with fakes in tests
- Prefer composition (wrapping an object that implements an interface) over inheritance
- Give a module a public API through an `index.ts`, and depend on interfaces, not concrete classes

## The case study

You are on call for `checkout-api`, `inventory-api` and `payments-api` (SLO 99.9% availability, p95 under 300 ms). The team's incident workflow lives in one tangled function that stores incidents in a global, reads the wall clock and pages by printing to the console. Today you refactor it into layers you can test, which `opsctl` will use in Session 12.

## 1 · Code along with the trainer

The `walkthrough/` files are starters. `STEP` comments tell you what to do; `TODO` comments hold the code to type. `TRY` lines are experiments: uncomment one, run `npm run typecheck`, read the error, then comment it out again.

| Step | File                                                         | Run it                     | Topic                                                               |
| ---- | ------------------------------------------------------------ | -------------------------- | ------------------------------------------------------------------- |
| 1    | [01-access-modifiers.ts](walkthrough/01-access-modifiers.ts) | `npm run lab -- 09 walk 1` | `private`, `readonly`, `#private`, parameter properties; emitted JS |
| 2    | [02-abstract-probes.ts](walkthrough/02-abstract-probes.ts)   | `npm run lab -- 09 walk 2` | `abstract` classes, `extends`, `super`, `protected`                 |
| 3    | [03-injection.ts](walkthrough/03-injection.ts)               | `npm run lab -- 09 walk 3` | Interfaces, `implements`, constructor injection, fakes              |
| 4    | [04-composition.ts](walkthrough/04-composition.ts)           | `npm run lab -- 09 walk 4` | Composition over inheritance; module boundaries with `index.ts`     |

After each step, run `npm run typecheck`. No output means no errors. If you fall behind, the finished code for every step is in [NOTES.md](NOTES.md).

**Careful with TRY 1.2c:** it's a checker-only experiment. A file that reads a `#private` field from outside its class won't even run, so comment it back before `walk 1`.

## 2 · Lab 8: refactor incident workflows into service/repository layers (pairs, about 25 minutes)

Start by reading [src/legacy-workflow.ts](src/legacy-workflow.ts), the "before" picture (don't edit it). Then read [src/ports.ts](src/ports.ts): the interfaces your new code depends on. [src/types.ts](src/types.ts) holds the incident types; it's complete. One person drives, one navigates; swap after task 1.

```
src/legacy-workflow.ts    one function: storage + clock + paging + rules     (read only)
src/types.ts              Incident, NewIncident, Result, WorkflowError        (complete)
src/ports.ts              Clock, Notifier, IncidentRepository interfaces     (complete)
src/adapters.ts           InMemoryIncidentRepository ← task 1; SystemClock, ConsoleNotifier (complete)
src/incident-service.ts   IncidentService ← task 2
src/index.ts              the public API ← task 3
src/demo.ts               wires it all together                              (complete)
```

1. **The repository** (`src/adapters.ts`, `TODO 1`). Turn the stub into an `InMemoryIncidentRepository` that `implements IncidentRepository`. Storage is a private detail: keep incidents in a `private readonly` `Map<string, Incident>`, and the last id in a `private` counter starting at 1000.
   - `nextId()` returns `'INC-1001'`, then `'INC-1002'`, … Each repository counts on its own.
   - `save(incident)` stores it under its id (saving the same id again replaces it); `findById(id)` returns it or `undefined`.
   - `list()` returns every incident in the order first saved.
2. **The service** (`src/incident-service.ts`, `TODO 2`). Port the rules from `legacy-workflow.ts` into `IncidentService`, using only `this.repo`, `this.clock` and `this.notifier`. No `new Date()`, no `console.log`, no module-level state.
   - **2a.** Make the constructor's three parameters `private readonly` parameter properties named `repo`, `clock` and `notifier`, typed by their **interfaces**.
   - **2b.** `open(input)` builds an incident (`id` from `repo.nextId()`, `status: 'open'`, `openedAt` and `updatedAt` from `clock.now().toISOString()`, `tags: input.tags ?? []`), saves it, pages it **only if it's critical**, and returns it.
   - **2c.** `acknowledge(id, assignee)` works only on an `open` incident. It saves a copy with `status: 'acknowledged'`, the assignee and a new `updatedAt`, and returns `{ ok: true, value }`.
   - **2d.** `resolve(id)` works on anything not already `resolved`.
   - Failures are **results, not exceptions**: an unknown id gives `{ ok: false, error: { kind: 'not-found', id } }`; a bad move gives `{ ok: false, error: { kind: 'invalid-transition', id, from, to } }`, for example resolving twice gives `from: 'resolved', to: 'resolved'`.
3. **The public API** (`src/index.ts`, `TODO 3`). Replace the five `export *` lines with named exports of the public API only (the list is in the file). Nothing from `legacy-workflow.ts`, and not `formatPage`. Re-export types with `export type { … }`.

**Expected demo output** (`npm run lab -- 09 demo`) when you're done:

```
PAGE checkout-api [critical] INC-1001 Checkout 5xx above SLO
opened               INC-1001 INC-1002 (only the critical one paged)
acknowledge          ok    INC-1001 acknowledged priya 2026-12-17T09:05:00.000Z
acknowledge again    error INC-1001 can't go acknowledged -> acknowledged
resolve              ok    INC-1001 resolved priya 2026-12-17T09:05:00.000Z
resolve again        error INC-1001 can't go resolved -> resolved
acknowledge unknown  error INC-9999 not found
```

## 3 · Run and check

```sh
npm run lab -- 09 test       # acceptance checks for this session (from the repo root)
npm run lab -- 09 demo       # runs src/demo.ts
npm run typecheck            # whole-repo type check
npm run lint                 # lint
```

The tests run your service with fakes: a clock fixed at `2026-12-17T09:00:00.000Z` that they move forward by hand, and a notifier that records what was paged. Four tests ask the compiler instead: they check that some code is **rejected** (a private field read from outside, an abstract class created with `new`, a hidden export imported).

**You're done when:**

- `npm run lab -- 09 test` shows 14 passed
- the demo prints the output above
- `npm run typecheck` and `npm run lint` are silent

## Stuck?

- `TS2304: Cannot find name 'IncidentRepository'` in `adapters.ts`? The interface lives in `ports.ts`; add it to the `import type` line at the top.
- `TS2420: Class 'InMemoryIncidentRepository' incorrectly implements interface 'IncidentRepository'`? Read the second line of the error: it names the missing method. Compare your class with the interface, method by method.
- The privacy test says `expected [ '5 2339', … ] to deeply equal [ '5 2341', … ]`? `2339` means "no such property": the parameters aren't fields yet. Add `private readonly` in front of each constructor parameter.
- `this.repo` is underlined with `Property 'repo' does not exist`? Same cause: a constructor parameter only becomes a field when it has a modifier in front of it.
- The `open` test fails on the timestamps? Take the time from `this.clock`, never from `new Date()`. The test's clock is fixed; the wall clock isn't.
- The paging test shows more ids than `['INC-1002']`? Only critical incidents are paged.
- `acknowledge` returns ok on an already-acknowledged incident? Check the status **before** you save anything.
- `TS1205: Re-exporting a type when 'verbatimModuleSyntax' is enabled requires using 'export type'`? Interfaces and type aliases disappear at runtime, so they go in a separate `export type { … } from '…'` line.
- `TS2305: Module '"./index.js"' has no exported member …` in `demo.ts`? Your public API is missing something the demo needs. Compare with the list in `index.ts`.

## Extra practice

1. Add `mitigate(id)` to the service: allowed from `open` or `acknowledged`, and `resolve` then works from `mitigated` too. Which test would you add first?
2. Add `list(filter?: { status?: IncidentStatus; service?: ServiceName })` to the service. Should the filtering live in the service or the repository? Argue it with your partner.
3. Write a `FileIncidentRepository` that implements the same interface and saves to a JSON file in `os.tmpdir()`. What in `IncidentService` had to change? (Nothing should.)
4. Write a composed notifier: `QuietHoursNotifier implements Notifier` that wraps another notifier and only passes on pages between 08:00 and 20:00 UTC, using an injected `Clock`.
5. Look at `LineNotifier` in `adapters.ts`. Add a `RecordingLineNotifier` that extends it and keeps the lines in an array. Then do the same with composition instead. Which one did you prefer, and why?
