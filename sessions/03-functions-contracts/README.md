# Session 03 · Functions and data contracts

Day 1 · 13:00–14:30 · [Study notes](NOTES.md)

**Goal:** write functions whose signatures are contracts the compiler enforces, and describe your data with object types that say exactly what is required, what is optional and what can never change.

## By the end you can

- Type a function's **parameters and return value**, and explain what the checker then guarantees to callers and to the function body
- Choose between an **optional parameter** (`x?: T`), a **default value** (`x: T = …`) and **`x: T | undefined`**
- Collect any number of arguments with a **rest parameter** (`...tags: string[]`), and name a **function type** (`type Clock = () => string`)
- Write **overloads** when the return type depends on the argument, and say why the implementation signature is hidden
- Describe objects with **object types**, **optional fields** and **`readonly`** (including `readonly string[]`), and know that `readonly` is shallow and compile-time only
- Explain **excess property checks** on object literals
- Pick between a **type alias** and an **interface**: `extends` vs `&`, declaration merging, and what only aliases can do

## The case study

You are on call for `checkout-api`, `inventory-api` and `payments-api` (SLO 99.9% availability, p95 under 300 ms). Today you write the **data contracts** for your on-call toolkit: what a service, a health check and an incident look like, and a small set of type-safe functions to open, assign, tag and print incidents. The `opsctl` CLI at the end of the course builds on these shapes.

## 1 · Code along with the trainer

The `walkthrough/` files are starters. `STEP` comments tell you what to do; type the code in each `TODO` (without the `//`). `TRY` lines are experiments: uncomment one, read the error, then comment it out again.

| Step | File                                                             | Run it                     | Topic                                                                    |
| ---- | ---------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------ |
| 1    | [01-typed-functions.ts](walkthrough/01-typed-functions.ts)       | `npm run lab -- 03 walk 1` | Typed parameters and returns; optional, default and rest; function types |
| 2    | [02-overloads.ts](walkthrough/02-overloads.ts)                   | `npm run lab -- 03 walk 2` | Overloads: when the return type depends on the argument                  |
| 3    | [03-object-types.ts](walkthrough/03-object-types.ts)             | `npm run lab -- 03 walk 3` | Object types, optional fields, `readonly`, excess property checks        |
| 4    | [04-alias-vs-interface.ts](walkthrough/04-alias-vs-interface.ts) | `npm run lab -- 03 walk 4` | Type aliases vs interfaces: `extends`, `&`, merging, unions and tuples   |

After each step, run `npm run typecheck`. No output means no errors. If you fall behind, the finished code for every step is in [NOTES.md](NOTES.md).

## 2 · Lab 3: model services, health checks and incidents (pairs, 25 minutes)

You work in two files: [src/model.ts](src/model.ts) (the types) and [src/incidents.ts](src/incidents.ts) (the functions). Every function already compiles but returns the wrong thing; the `TODO` comments say what to write. One person drives, one navigates; **swap drivers after Task 1**.

Run the tests often. They show you which task is next:

```sh
npm run lab -- 03 test
```

### Task 1 · Tighten the contracts in `model.ts` (about 7 minutes)

1. **TODO 1a, `Incident`:** make `id` readonly; make `tags` readonly **and** a readonly array (`readonly string[]`); make `assignee` optional (`assignee?: string`) instead of `string | undefined`.
2. **TODO 1b, `NewIncident`:** add an optional `tags` field, a readonly list of strings. (`severity` is already optional; use it as your model.)
3. **TODO 1c, `Service`:** write and export a new interface: a readonly `name` (a `ServiceName`), `team` (string), `sloMs` (number) and an optional readonly list `dependsOn` of `ServiceName`.

The tests check these **with the compiler**. For example, after Task 1 this must be an error:

```ts
incident.id = 'INC-2000'; // TS2540: Cannot assign to 'id' because it is a read-only property.
```

and this must compile, with no `assignee` key at all:

```ts
const incident: Incident = {
  id: 'INC-1001',
  service: 'checkout-api',
  /* … */ tags: [],
};
```

**Checkpoint:** `Tests  10 failed | 4 passed (14)`.

### Task 2 · Open, assign and tag incidents in `incidents.ts` (about 10 minutes)

1. **TODO 2a, `openIncident(id, input, clock?)`:** give `clock` the default value `systemClock`. Severity defaults to `'minor'`, tags to `[]`. Status is `'open'`. `openedAt` and `updatedAt` both come from **one** call to `clock()`. Don't set `assignee`.

   ```ts
   openIncident(
     'INC-1001',
     { service: 'checkout-api', title: 'Checkout p95 above 300 ms' },
     () => '2026-12-16T09:00:00.000Z',
   );
   // { id: 'INC-1001', service: 'checkout-api', title: 'Checkout p95 above 300 ms', severity: 'minor',
   //   status: 'open', openedAt: '2026-12-16T09:00:00.000Z', updatedAt: '2026-12-16T09:00:00.000Z', tags: [] }
   ```

2. **TODO 2b, `assign(incident, assignee, clock?)`:** return a **new** incident with `assignee` set and `updatedAt` from the clock. The incident passed in must not change.
3. **TODO 2c, `addTags(incident, ...tags)`:** return a new incident with the new tags appended, skipping any that are already there. `addTags(i, 'latency', 'eu-west-1', 'latency')` adds two tags.

**Checkpoint:** `Tests  5 failed | 9 passed (14)`. Then `npm run lab -- 03 demo` prints real timestamps.

### Task 3 · Print incidents and parse durations (about 8 minutes)

1. **TODO 3a, `formatIncident(incident, options?)`:** destructure the options with defaults, `{ showTags = false, maxTitle = 40 }`. A title longer than `maxTitle` is cut to `maxTitle - 1` characters, trailing spaces trimmed, then `…` is added.

   ```
   INC-1001 [major] checkout-api: Checkout p95 above 300 ms in eu-west-1… (open, unassigned)
   INC-1001 [major] checkout-api: Checkout p95 above 300 ms in eu-west-1 since 08:50 (open, @dana) #p95     ← { showTags: true, maxTitle: 100 }
   ```

2. **TODO 3b, `parseDuration`:** add two **overload signatures** above the implementation, so that a string gives a `number` and a list gives a `number[]`. Then implement it: `'250ms'` → `250`, `'30s'` → `30000`, `'5m'` → `300000`, `'2h'` → `7200000`, `['1s', '1m']` → `[1000, 60000]`. Anything else throws `invalid duration: "5 minutes" (use a number and a unit: 250ms, 30s, 5m, 2h)`.

**Expected demo output** when you're done (`npm run lab -- 03 demo`):

```
INC-1001 [minor] checkout-api: Checkout p95 above 300 ms in eu-west-1 (open, unassigned)
INC-1001 [minor] checkout-api: Checkout p95 above 300 ms in eu-west-1 (open, @dana) #latency #eu-west-1
INC-1002 [major] payments-api: Card authorisations failing for one acq… (open, unassigned)
INC-1002 [major] payments-api: Card authorisations… (open, unassigned)
opened 2026-12-16T09:00:00.000Z updated 2026-12-16T09:02:30.000Z
timeouts in ms: [ 250, 30000, 300000, 7200000 ]
```

## 3 · Run and check

```sh
npm run lab -- 03 test       # acceptance checks for this session (from the repo root)
npm run lab -- 03 demo       # runs src/demo.ts with your functions
npm run typecheck            # whole-repo type check
npm run lint                 # lint
```

Some tests run your code; others hand a small snippet to the compiler and check that it reports the right error (or none). A failing compiler test prints the error codes it expected and the ones it got.

**You're done when:**

- `npm run lab -- 03 test` shows `Tests  14 passed (14)`
- `npm run typecheck` prints nothing
- the demo prints the expected output above

## Stuck?

- A compiler test says `assigning to id: expected [] to deeply equal [ 2540 ]`? The compiler accepted a line the test expected it to reject (`[]` means "no errors"). Which modifier makes a property impossible to assign?
- A compiler test prints `line 2: TS2741 Property 'assignee' is missing …`? The test expected that snippet to compile. Read the message: it names the field your type still requires.
- `incident.tags.push(...)` is rejected with `TS2339: Property 'push' does not exist on type 'readonly string[]'`? Good: that's Task 1 working. Build a new array with spread instead of changing the old one.
- `TS2322: Type 'readonly string[] | undefined' is not assignable to type 'readonly string[]'` in `openIncident`? An optional field may be missing. What does `??` do?
- The `assign` test says `expected { … } not to be { … }`, "Compared values have no visual difference"? You returned the same object you were given, changed. Return a new one: `{ ...incident, … }`.
- `TS2394: This overload signature is not compatible with its implementation signature`? The implementation's parameter must accept everything every overload accepts. Compare `readonly string[]` in the overload with your implementation.
- `TS2383: Overload signatures must all be exported or non-exported`? Every signature line needs the same `export`.
- The formatted title is one character off? Cut to `maxTitle - 1` characters, `trimEnd()`, then add `…` (one character).

## Extra practice

1. In `incidents.ts`, write `slowest(...checks: HealthCheck[]): HealthCheck | undefined` that returns the check with the highest `latencyMs`. Call it with no checks, one check and a spread array. What is the return type when you call it with no arguments, and why does it need `| undefined`?
2. Add a third overload: `parseDuration(texts: readonly string[], unit: 's'): number[]` that returns seconds instead of milliseconds. What has to change in the implementation signature?
3. Make `formatIncident` accept a `Formatter`-style function in its options (`render?: (incident: Incident) => string`) and use it when present. Which is easier to read: an option, or an overload?
4. Write `interface Incident` again as a `type` alias in a scratch file. Then try to add a field to it with a second declaration, as you can with an interface. Which error do you get?
