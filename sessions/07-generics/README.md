# Session 07 · Generic abstractions

Day 2 · 13:00–14:30 · [Study notes](NOTES.md)

**Goal:** write code once and use it, fully typed, for many kinds of data. A generic function, interface or class takes a **type parameter** (`<T>`) the way a function takes a value parameter, so one `Repository<T>` can store incidents, runbooks or anything else with an `id`, and the compiler still knows exactly what comes back.

## By the end you can

- Explain why `any` and `unknown` are poor answers to "this works for many types", and what a type parameter `<T>` does instead
- Write generic functions with one or more type parameters, and let TypeScript **infer** the type arguments (or pass them explicitly)
- **Constrain** a type parameter with `extends` (`T extends { id: string }`) so the function can use what the constraint promises
- Use `keyof T` (the union of a type's property names) and the **indexed access type** `T[K]` (the type of property `K`) to write key-safe helpers such as `pluck` and `sortBy`
- Write generic interfaces, type aliases and classes: `Result<T, E>`, `Page<T>`, `TtlCache<K, V>`
- Give a type parameter a **default** (`<T, E = Error>`), and recognise when inference has nothing to go on

## The case study

You are on call for `checkout-api`, `inventory-api` and `payments-api` (SLO 99.9% availability, p95 under 300 ms). Your toolkit now stores incidents, and someone wants runbooks stored the same way. Today: one generic repository with paging, sorting and filtering that works for both, without copy-paste and without `any`.

## 1 · Code along with the trainer

The `walkthrough/` files are starters. Each `TODO` shows the code to type; `STEP` comments say what it shows. `TRY` lines are experiments: uncomment one, read the error, then comment it out again. Files 1–3 end with two lines that only keep the linter quiet about unused imports: delete them first.

| Step | File                                                           | Run it                     | Topic                                                                                    |
| ---- | -------------------------------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------- |
| 1    | [01-why-generics.ts](walkthrough/01-why-generics.ts)           | `npm run lab -- 07 walk 1` | `any` vs `unknown` vs `<T>`; inference; several type parameters (`groupBy`, `mapValues`) |
| 2    | [02-constraints-keyof.ts](walkthrough/02-constraints-keyof.ts) | `npm run lab -- 07 walk 2` | Constraints with `extends`; `keyof`; indexed access `T[K]`; `pluck` and `sortBy`         |
| 3    | [03-generic-types.ts](walkthrough/03-generic-types.ts)         | `npm run lab -- 07 walk 3` | Generic type aliases and interfaces: `Result<T, E>`, `Page<T>`                           |
| 4    | [04-classes-defaults.ts](walkthrough/04-classes-defaults.ts)   | `npm run lab -- 07 walk 4` | A generic class `TtlCache<K, V>`; when inference fails; defaults `<T, E = Error>`        |

After each step, run `npm run typecheck`. No output means no errors. If you fall behind, the finished code for every step is in [NOTES.md](NOTES.md).

## 2 · Lab 6: a generic `Repository<T>` with paginated results (pairs, 25 minutes)

You work in two files in [src/](src/):

- [`contracts.ts`](src/contracts.ts): the types. `Result<T, E>`, `Page<T>`, `RepoError`, `ListQuery<T>`, `Repository<T>` and a `whereEquals` filter helper. The shapes are already written (the tests and the demo use them); your job is to make the compiler **enforce** them.
- [`in-memory-repository.ts`](src/in-memory-repository.ts): `InMemoryRepository<T>`, a class that implements `Repository<T>` with a `Map`. Its methods compile but return wrong answers.

[`src/demo.ts`](src/demo.ts) uses one class for incidents and runbooks. Run it with `npm run lab -- 07 demo` before you start and after each task.

One person drives, one navigates; **swap at task 3**.

### Task 1 · Tighten the contracts (`contracts.ts`, TODO 1a–1d)

| TODO | Change                                                                                                           | What the compiler then does                                           |
| ---- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| 1a   | Give `Result`'s error type a default: `E = Error`                                                                | `Result<number>` is accepted and means `Result<number, Error>`        |
| 1b   | Constrain `Repository<T>` to `T extends Entity`                                                                  | `Repository<{ name: string }>` is rejected: no `id`                   |
| 1c   | Type `ListQuery<T>`'s `sortBy` as `keyof T` instead of `string`                                                  | `sortBy: 'duration'` is rejected for a type with no `duration`        |
| 1d   | Make `whereEquals` take `<T, K extends keyof T>(key: K, value: T[K])` and return `(item) => item[key] === value` | `whereEquals('minutes', '15')` is rejected when `minutes` is a number |

After 1b, `npm run typecheck` reports `TS2344: Type 'T' does not satisfy the constraint 'Entity'` in `in-memory-repository.ts`. That's expected: it's TODO 2a.

### Task 2 · Store, fetch and remove (`in-memory-repository.ts`, TODO 2a–2d)

- **2a.** Give `InMemoryRepository<T>` the same constraint as the interface, and add `type Entity` to the import. Now `item.id` is allowed inside the class.
- **2b.** `get(id)`: return `ok(item)` if the id is stored, otherwise ``err({ kind: 'not-found', id, message: `no item with id '${id}'` })``.
- **2c.** `save(item)`: store the item under `item.id` (an item with the same id is replaced, and keeps its position), and return it.
- **2d.** `remove(id)`: like `get`, but also delete the item when it was found. Removing an id that isn't there is a `not-found` error.

```ts
const repo = new InMemoryRepository<Incident>(incidents);
repo.get('INC-1002'); // { ok: true, value: { id: 'INC-1002', ... } }
repo.get('INC-9999'); // { ok: false, error: { kind: 'not-found', id: 'INC-9999', message: "no item with id 'INC-9999'" } }
```

Checkpoint: `npm run lab -- 07 test` shows `7 failed | 9 passed`.

### Task 3 · List with paging, sorting and filtering (`in-memory-repository.ts`, TODO 3)

`list(query)` works in four steps, in this order:

1. **Validate.** `page` defaults to `1`, `pageSize` to `DEFAULT_PAGE_SIZE` (20). Return `err({ kind: 'invalid-query', message })` when `page` isn't a whole number of 1 or more, or `pageSize` isn't a whole number from 1 to `MAX_PAGE_SIZE` (100). The message **starts with the field name**: `page must be …` or `pageSize must be …`.
2. **Filter.** Start from `[...this.#items.values()]` (insertion order) and keep the items `query.filter` accepts, if there is a filter.
3. **Sort.** If `query.sortBy` is set, sort by that property using `compareValues(a[key], b[key])`. Sorting must be **stable** (items that compare equal keep insertion order). For `order: 'desc'`, flip the comparison; don't reverse the array afterwards, because that would also reverse the ties.
4. **Page.** Cut out the requested page and return `ok({ items, page, pageSize, total, hasNext })`, where `total` counts all items that passed the filter and `hasNext` says whether a later page has items. A page past the end is not an error: it has no items.

With the five incidents from the demo (`INC-1001` to `INC-1005`):

| Query                                                    | Result                                                                                   |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `{}`                                                     | page 1, pageSize 20, all 5 in insertion order, total 5, hasNext false                    |
| `{ pageSize: 2, page: 3 }`                               | `[INC-1005]`, total 5, hasNext false                                                     |
| `{ pageSize: 2, page: 4 }`                               | `[]`, total 5, hasNext false (ok, not an error)                                          |
| `{ pageSize: 101 }`                                      | `invalid-query`: `pageSize must be a whole number from 1 to 100, got 101`                |
| `{ sortBy: 'severity' }`                                 | critical first (`INC-1002`, `INC-1004`), then major (`INC-1001`, `INC-1005`), then minor |
| `{ filter: whereEquals('status', 'open'), pageSize: 2 }` | `[INC-1001, INC-1002]`, total 3, hasNext true                                            |

When it works, `npm run lab -- 07 demo` prints:

```
open incidents by severity: page 1 (size 2) of 3 item(s), hasNext=true
  INC-1002  critical  payments-api   Card authorisations failing
  INC-1001  major     checkout-api   Checkout p95 above 300 ms
open incidents, page 2: page 2 (size 2) of 3 item(s), hasNext=false
  INC-1005  major     payments-api   Refund queue backing up
bad query: error (invalid-query) pageSize must be a whole number from 1 to 100, got 500
get INC-9999: not-found: no item with id 'INC-9999'
runbooks, quickest first: page 1 (size 20) of 3 item(s), hasNext=false
   5 min  RB-payments-failover
  15 min  RB-checkout-latency
  30 min  RB-inventory-resync
```

## 3 · Run and check

```sh
npm run lab -- 07 test       # acceptance tests for this session
npm run lab -- 07 demo       # the demo: incidents and runbooks through one class
npm run typecheck            # whole-repo type check
npm run lint                 # lint
```

Six of the tests check **types**, not behaviour: they compile small snippets and expect the compiler to reject wrong code (a repository of a type without `id`, a `sortBy` key that doesn't exist, using `get()`'s value without checking `ok`, a filter value of the wrong type).

**You're done when:**

- `npm run lab -- 07 test` shows `16 passed (16)`
- `npm run typecheck` prints nothing
- `npm run lab -- 07 demo` prints the output above

## Stuck?

- `TS2344: Type 'T' does not satisfy the constraint 'Entity'` on the class line? The interface now demands `T extends Entity`; the class must promise the same (TODO 2a).
- `TS2339: Property 'id' does not exist on type 'T'`? Inside the class, `T` could be anything until you constrain it.
- `TS7053: Element implicitly has an 'any' type because expression of type 'string' can't be used to index type …` when you write `a[sortBy]`? `sortBy` is still a `string`. What type would make it a known property name (TODO 1c)?
- `TS18048: 'page' is possibly 'undefined'`? The query's fields are optional. Where can you give them defaults in one line?
- The type test for `@bad-value` still fails? `value` must be typed by the key you were given, not by "any property of T".
- The sort test fails only for `'desc'`? Look at the order of the ties. Did you reverse the array?
- `total` is wrong? Count after filtering but before slicing.

## Extra practice

1. Add `count(filter?: (item: T) => boolean): number` to the interface and the class. Which file does the compiler make you change first?
2. Write `function indexBy<T, K extends keyof T>(items: readonly T[], key: K): Map<T[K], T>` and use it to index incidents by `id`. What's the type of the map's keys if you index by `service`?
3. Make `list` accept `sortBy` as an array of keys (`readonly (keyof T)[]`), sorting by the first key, then the second for ties.
4. Write a second implementation, `ReadOnlyRepository<T extends Entity>`, whose `save` and `remove` always return an error. What does the compiler say if `save` returns a `Result`? (Hint: compare with the interface.) What would you change in the contract?
