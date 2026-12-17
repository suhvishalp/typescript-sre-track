# Session 08 · Advanced type transformation

Day 2 · 14:45–16:15 · [Study notes](NOTES.md)

**Goal:** stop writing the same property list twice. Describe an incident **once**, then let the compiler derive every other shape from it: what a caller sends to create one, what an update may change, the short summary for a list, a table with one entry per service, and the names and payloads of every event your tooling emits. When the source type changes, every derived type follows.

## By the end you can

- Use the built-in utility types `Partial`, `Required`, `Pick`, `Omit`, `Record` and `Readonly` to derive new object types from an existing one
- Write your own **mapped types** (`{ [K in keyof T]: … }`), add or remove the `readonly` and `?` modifiers, and rename keys with `as`
- Write **conditional types** (`T extends U ? X : Y`), explain how they distribute over a union, and pull a type out of another with `infer`
- Read the types off an existing function with `ReturnType`, `Parameters` and `Awaited`
- Build string patterns with **template literal types**, such as event names `` `check.${ServiceName}.down` `` and metric names `` `opsctl_${string}_total` ``

## The case study

You are on call for `checkout-api`, `inventory-api` and `payments-api` (SLO: 99.9% availability, p95 under 300 ms). Every session adds a typed tool to your on-call toolkit. Today: the data contracts for the `opsctl` incident tool (create, update and summary shapes, all derived from one `Incident` type) and a typed event bus that only accepts real event names with the right payloads.

## 1 · Code along with the trainer

The `walkthrough/` files are starters. `STEP` comments say what each part does; type the code from each `TODO` (delete the `TODO` comment as you go). `TRY` lines are experiments: uncomment one, read what the checker says, then comment it out again. [helpers/incident.ts](walkthrough/helpers/incident.ts) holds the `Incident` model; you read it, you don't change it.

| Step | File                                                           | Run it                     | Topic                                                            |
| ---- | -------------------------------------------------------------- | -------------------------- | ---------------------------------------------------------------- |
| 1    | [01-utility-types.ts](walkthrough/01-utility-types.ts)         | `npm run lab -- 08 walk 1` | `Pick`, `Omit`, `Partial`, `Required`, `Readonly`, `Record`      |
| 2    | [02-mapped-types.ts](walkthrough/02-mapped-types.ts)           | `npm run lab -- 08 walk 2` | Mapped types, `-readonly` and `-?`, key remapping with `as`      |
| 3    | [03-conditional-types.ts](walkthrough/03-conditional-types.ts) | `npm run lab -- 08 walk 3` | Conditional types, distribution, `infer`, `ReturnType`/`Awaited` |
| 4    | [04-template-literals.ts](walkthrough/04-template-literals.ts) | `npm run lab -- 08 walk 4` | Template literal types, `Uppercase`, `infer` in a pattern        |

**Hover over every type you create.** Most of today's results are types, not output: the editor's hover shows what the checker worked out. After each step, run `npm run typecheck` (no output means no errors). If you fall behind, the finished code for every step is in [NOTES.md](NOTES.md).

## 2 · Lab 7: derive create/update DTOs and typed event maps (pairs, 25 minutes)

One person drives, one navigates; swap after task 1. You work in two files: [src/incident.ts](src/incident.ts) (tasks 1 and 3) and [src/events.ts](src/events.ts) (task 2). Each `TODO` has a stub that compiles but is wrong; replace it.

**The rule for the whole lab:** derive every type from `Incident` (or from `ServiceName`). Don't copy a property list by hand.

### Task 1 · DTOs from one source of truth (`src/incident.ts`)

**1a · Types.** Replace the three stubs:

- `CreateIncident`: what a caller sends to open an incident. Everything in `Incident` **except** the server-managed fields (`ServerManaged`: `id`, `status`, `openedAt`, `updatedAt`). `severity` and `tags` are **optional**; the rest stays as it is (`assignee` stays optional). The helper `Optional<T, K>` is already written for you.
- `UpdateIncident`: what a caller sends to change an incident. Any of `title`, `severity`, `status`, `assignee`, all optional. Never `id`, `service`, `tags` or the timestamps.
- `IncidentSummary`: just `id`, `service`, `severity` and `status`.

**1b · `createIncident(input, id, now)`** returns a full `Incident`: the caller's fields, plus `id`, `status: 'open'`, `openedAt` and `updatedAt` (both `now`). `severity` defaults to `'major'` and `tags` to `[]`.

```ts
createIncident(
  { service: 'checkout-api', title: 'p95 latency over 300 ms' },
  'INC-2001',
  '2026-12-16T09:00:00.000Z',
);
// → { service: 'checkout-api', title: 'p95 latency over 300 ms', severity: 'major', tags: [],
//     id: 'INC-2001', status: 'open', openedAt: '2026-12-16T09:00:00.000Z', updatedAt: '2026-12-16T09:00:00.000Z' }
```

**1c · `applyUpdate(incident, patch, now)`** returns a **new** incident with the patch applied and `updatedAt` set to `now`. The incident you were given doesn't change.

**1d · `summarize(incident)`** returns only the summary fields, no others.

Once the types are right, the checker rejects these (the tests check that it does):

```ts
createIncident({ service: 'checkout-api', title: 'Slow', id: 'INC-1' }, …);   // no id from callers
applyUpdate(incident, { id: 'INC-9999' }, now);                               // a patch never carries id
applyUpdate(incident, { status: 'closed' }, now);                             // not an IncidentStatus
```

### Task 2 · A typed event map and emitter (`src/events.ts`)

**2a · `CheckDownEvents`:** one event per service, named `check.<service>.down`, so `'check.checkout-api.down'`, `'check.inventory-api.down'` and `'check.payments-api.down'`. The payload is `{ service, status: number, latencyMs: number }`, where `service` is **that same service** (the literal type, not any `ServiceName`). Build it with a mapped type over `ServiceName`, renaming keys with `as` and a template literal.

**`IncidentEvents`:** every event name and its payload:

| Event                                   | Payload                                 |
| --------------------------------------- | --------------------------------------- |
| `incident.opened`                       | `Incident`                              |
| `incident.updated`                      | `{ id: string; patch: UpdateIncident }` |
| `incident.resolved`                     | `IncidentSummary`                       |
| the three `check.<service>.down` events | from `CheckDownEvents`                  |

**2b · `EventName`:** the union of all six event names. Derive it; don't list them.

**2c · `createEmitter<Events>()`** returns `{ on, emit }`. The `Emitter` interface is already written: `on(name, handler)` registers a handler for one event; `emit(name, payload)` calls that event's handlers in the order they were added. An event nobody listens to is ignored.

```ts
const bus = createEmitter<IncidentEvents>();
bus.on('check.payments-api.down', (check) =>
  console.log(check.service, check.status),
);
bus.emit('check.payments-api.down', {
  service: 'payments-api',
  status: 503,
  latencyMs: 87,
});
// prints: payments-api 503
bus.emit('incident.closed', { id: 'INC-1' }); // compile error: no such event
```

### Task 3 · One entry per service (`src/incident.ts`)

**3a · `SloTable`:** one number for **every** service, and no other keys. The checker should reject a table that forgets a service.

**3b · `countOpenByService(incidents)`:** how many incidents are not `'resolved'`, for every service, with `0` for a quiet service.

```ts
countOpenByService([]); // → { 'checkout-api': 0, 'inventory-api': 0, 'payments-api': 0 }
```

When everything passes, run the demo: `npm run lab -- 08 demo`. It opens, updates and resolves an incident through your emitter.

## 3 · Run and check

```sh
npm run lab -- 08 test       # acceptance checks for this session (from the repo root)
npm run lab -- 08 demo       # the whole lab wired together
npm run typecheck            # whole-repo type check
npm run lint                 # lint
```

About half the tests are **type tests**: they hand a snippet of wrong code to the compiler and check that it is rejected, with the right error on the right line. A type test fails when your types are too loose, even if all your functions work.

**You're done when:**

- `npm run lab -- 08 test` shows 14 passed
- `npm run typecheck` prints nothing
- `npm run lab -- 08 demo` prints the incident going from `opened` to `resolved`

## Stuck?

- A type test says `expected [] to deeply equal [ '6:2339' ]`? Each entry is `line:error code` for the snippet in the test. An empty list means the compiler accepted code it should reject: your type is too loose. Hover over it and compare with the task. A partial list (`expected [ '8:2322' ] to deeply equal [ '6:2353', '7:2353', '8:2322' ]`) tells you which lines of the snippet still get through.
- `createIncident({ service, title })` is red in `demo.ts` or `lab.test.ts` with `missing the following properties … tags, severity`? You removed the server-managed fields but didn't make `severity` and `tags` optional. Look at `Optional<T, K>` above the stubs.
- `summarize` compiles, but its test shows extra properties? Returning the whole incident is allowed by the type (an object with _more_ properties still fits), but it isn't a summary. Build a new object with just the four fields.
- `return {}` in `countOpenByService` turned red with `TS2739`? Good: your `SloTable` now demands every service. Start from an object with all three set to 0.
- `Object is possibly 'undefined'` on `handlers[name]`? Nobody may have registered for that event yet. `??=` assigns only when the left side is `undefined`; `?? []` gives a default when reading.
- Your `check.…` keys come out as `'checkout-api'` instead of `'check.checkout-api.down'`? Look at `Getters<T>` in code-along 2: which part of it renames each key? A template literal type uses backticks, not quotes.

## Extra practice

1. **See the flat shape.** Hover over `CreateIncident`: the editor shows the formula (`Omit<…> & Partial<…>`), not the result. Write `type Simplify<T> = { [K in keyof T]: T[K] };` and hover over `Simplify<CreateIncident>`. Why does that work?
2. **Handlers map.** Write `type Handlers<E> = { [K in keyof E]?: (payload: E[K]) => void };` and a function `onAll(bus, handlers: Handlers<IncidentEvents>)` that registers each one. Which mapped-type modifier did you use, and why?
3. **Parse an event name.** Write ``type ServiceFromEvent<E> = E extends `check.${infer S}.down` ? S : never;`` What is `ServiceFromEvent<EventName>`? Why do the `incident.*` names disappear?
4. **Deep readonly.** Write `DeepReadonly<T>` that makes nested objects and arrays read-only too (hint: a conditional type inside a mapped type). Try it on `IncidentEvents['incident.updated']`.
5. **A loophole.** `applyUpdate(incident, { title: undefined }, now)` compiles. What happens at runtime? Look up the `exactOptionalPropertyTypes` compiler option. Would you turn it on?
