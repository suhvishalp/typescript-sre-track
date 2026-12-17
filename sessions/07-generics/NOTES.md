# Session 07 study notes · Generic abstractions

[Session lab](README.md)

These notes follow the code-along in order. Each section has the idea, then the finished code from the walkthrough so you can catch up or revise. Outputs are from macOS; they're the same on Linux and Windows.

---

## 1. The problem: one function, many types

You often want the same logic for different kinds of data: "the first item", "group by a field", "one page of results". Without generics there are three options, and two of them are bad:

| Option             | Signature                                          | What the caller gets back | Problem                                                                                                                                |
| ------------------ | -------------------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `any`              | `firstAny(items: readonly any[]): any`             | `any`                     | Checking is switched off. `a.titel` (a typo) compiles and is `undefined` at runtime.                                                   |
| `unknown`          | `firstUnknown(items: readonly unknown[]): unknown` | `unknown`                 | Safe, but useless: you must narrow it before you can touch any property, although the caller knew perfectly well it was an `Incident`. |
| **Type parameter** | `first<T>(items: readonly T[]): T \| undefined`    | **The caller's own type** | None. The type flows in with the argument and out with the result.                                                                     |

A **type parameter** (`T`) is a placeholder for a type, declared in angle brackets after the function name. Each call fills it in with a **type argument**. Usually TypeScript **infers** the type argument from the values you pass: `first(incidents)` sees `readonly Incident[]` and sets `T = Incident`. You can also pass it explicitly: `first<number>([300, 250])`. An explicit type argument is checked against the values: `first<number>(['300'])` is an error.

Why `T | undefined`? The repo has `noUncheckedIndexedAccess` on, so `items[0]` might be `undefined` (the array could be empty). The return type says so honestly, and callers write `incident?.title`.

**Several type parameters.** A function can have as many as it needs. `groupBy<T, K>` takes items of type `T` and a function that computes a key of type `K`, and returns `Map<K, T[]>`. Both are inferred from the arguments: the callback `(i) => i.service` returns a `ServiceName`, so `K = ServiceName`.

**Naming.** `T` (type), `K` (key), `V` (value), `E` (error), `R` (result) are conventions. Use descriptive names (`TItem`) when there are many.

**At runtime, generics don't exist.** Type parameters are erased like every other type. `first<number>(…)` compiles to `first(…)`. You can't write `if (T === Incident)`.

### Walkthrough step 1 code

```ts
import { checks, incidents } from './helpers/incidents.js';

// STEP 1.1 — any: it compiles, and the type is lost. Typos get through.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function firstAny(items: readonly any[]): any {
  return items[0];
}
const a = firstAny(incidents);
console.log('1.1 firstAny title:', a.titel); // misspelt, and nobody complains

// STEP 1.2 — unknown: safe, but you can't use the result without checking it first.
function firstUnknown(items: readonly unknown[]): unknown {
  return items[0];
}
const b = firstUnknown(incidents);
console.log('1.2 firstUnknown gives back:', typeof b);

// STEP 1.3 — a type parameter: the caller's type flows through to the result.
function first<T>(items: readonly T[]): T | undefined {
  return items[0];
}
const incident = first(incidents); // T is inferred as Incident
const check = first(checks); // T is inferred as HealthCheck
console.log('1.3 first incident:', incident?.title);
console.log('1.3 first check:', check?.latencyMs, 'ms');
console.log('1.3 explicit type argument:', first<number>([300, 250]));

// STEP 1.4 — more than one type parameter.
function groupBy<T, K>(
  items: readonly T[],
  keyOf: (item: T) => K,
): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

function mapValues<K, V, R>(map: Map<K, V>, fn: (value: V) => R): Map<K, R> {
  const result = new Map<K, R>();
  for (const [key, value] of map) result.set(key, fn(value));
  return result;
}

const byService = groupBy(incidents, (i) => i.service); // Map<ServiceName, Incident[]>
const counts = mapValues(byService, (list) => list.length); // Map<ServiceName, number>
console.log('1.4 incidents per service:', Object.fromEntries(counts));
const bySeverity = groupBy(incidents, (i) => i.severity);
console.log(
  '1.4 critical:',
  bySeverity.get('critical')?.map((i) => i.id),
);
```

Output:

```
1.1 firstAny title: undefined
1.2 firstUnknown gives back: object
1.3 first incident: Checkout p95 above 300 ms
1.3 first check: 123 ms
1.3 explicit type argument: 300
1.4 incidents per service: { 'checkout-api': 2, 'payments-api': 2, 'inventory-api': 1 }
1.4 critical: [ 'INC-1002', 'INC-1004' ]
```

The `TRY` lines give:

```
TS18046: 'b' is of type 'unknown'.                                              ← console.log(b.title)
TS2322: Type 'string' is not assignable to type 'number'.                       ← first<number>(['300'])
TS2551: Property 'titel' does not exist on type 'Incident'. Did you mean 'title'?   ← incident?.titel
```

## 2. Constraints, `keyof` and indexed access (code-along 2)

### Constraints: `T extends …`

Inside `first<T>`, TypeScript knows nothing about `T`, so you can't read any property of it. A **constraint** says what every `T` must have, and in return lets the function use it:

```ts
function slowest<T extends { latencyMs: number }>(
  items: readonly T[],
): T | undefined;
```

- Any type with a numeric `latencyMs` is accepted: `HealthCheck`, or an ad-hoc `{ region, latencyMs }` object.
- `slowest(incidents)` is rejected: `Property 'latencyMs' is missing in type 'Incident'`.
- **The full type comes back.** `slowest(checks)` returns `HealthCheck | undefined`, so `.service` is available. A non-generic `slowest(items: readonly { latencyMs: number }[])` would return only `{ latencyMs: number }` and lose every other field.

`extends` here means "is assignable to", not class inheritance.

### `keyof T`

`keyof Incident` is the **union of `Incident`'s property names**: `'id' | 'service' | 'title' | 'severity' | 'status' | 'openedAt' | 'updatedAt' | 'assignee' | 'tags'`. A variable of that type only accepts real property names; `'sev'` is an error.

### Indexed access: `T[K]`

`Incident['severity']` is **the type of the `severity` property**: `'critical' | 'major' | 'minor'`. Written with type parameters, `T[K]` is "the type of property `K` of `T`".

Put together, `K extends keyof T` means "K is one of T's property names", and `T[K]` is the type you get when you read it:

```ts
function getField<T, K extends keyof T>(item: T, key: K): T[K];
getField(incident, 'severity'); // Severity
getField(incident, 'tags'); // readonly string[]
getField(incident, 'priority'); // error: not a key of Incident
```

| Expression             | Means                           | Example result                     |
| ---------------------- | ------------------------------- | ---------------------------------- |
| `keyof Incident`       | All property names              | `'id' \| 'service' \| … \| 'tags'` |
| `Incident['severity']` | Type of one property            | `'critical' \| 'major' \| 'minor'` |
| `K extends keyof T`    | K must be a property name of T  | `'severity'`                       |
| `T[K]`                 | Type of property K of T         | `Severity` when K is `'severity'`  |
| `T[K][]`               | Array of that property's values | `string[]` when K is `'id'`        |

### Walkthrough step 2 code

```ts
import { checks, incidents, type Incident } from './helpers/incidents.js';

// STEP 2.1 — a constraint: T can be any type, as long as it has latencyMs: number.
function slowest<T extends { latencyMs: number }>(
  items: readonly T[],
): T | undefined {
  let worst: T | undefined;
  for (const item of items) {
    if (worst === undefined || item.latencyMs > worst.latencyMs) worst = item;
  }
  return worst;
}
const worst = slowest(checks); // HealthCheck | undefined: the full type comes back
console.log('2.1 slowest:', worst?.service, worst?.latencyMs, 'ms');
const probes = [
  { region: 'eu-west-1', latencyMs: 180 },
  { region: 'us-east-1', latencyMs: 240 },
];
console.log('2.1 slowest region:', slowest(probes)?.region);

// STEP 2.2 — keyof: the union of a type's property names.
type IncidentKey = keyof Incident; // 'id' | 'service' | 'title' | ... | 'tags'
const column: IncidentKey = 'severity';
console.log('2.2 a key of Incident:', column);

// STEP 2.3 — indexed access: T[K] is the type of property K of T.
type IncidentSeverity = Incident['severity']; // 'critical' | 'major' | 'minor'
const worstCase: IncidentSeverity = 'critical';
console.log("2.3 Incident['severity'] allows:", worstCase);

function getField<T, K extends keyof T>(item: T, key: K): T[K] {
  return item[key];
}
const firstIncident = incidents[0];
if (firstIncident) {
  const severity = getField(firstIncident, 'severity'); // Severity
  const tags = getField(firstIncident, 'tags'); // readonly string[]
  console.log('2.3 getField:', severity, tags.length);
}

// STEP 2.4 — keyof in real helpers: pluck a column, sort by a column.
function pluck<T, K extends keyof T>(items: readonly T[], key: K): T[K][] {
  return items.map((item) => item[key]);
}

function sortBy<T, K extends keyof T>(items: readonly T[], key: K): T[] {
  return [...items].sort((x, y) =>
    x[key] < y[key] ? -1 : x[key] > y[key] ? 1 : 0,
  );
}

console.log('2.4 ids:', pluck(incidents, 'id'));
console.log('2.4 latencies:', pluck(checks, 'latencyMs'));
console.log('2.4 oldest first:', pluck(sortBy(incidents, 'openedAt'), 'id'));
```

Output:

```
2.1 slowest: inventory-api 412 ms
2.1 slowest region: us-east-1
2.2 a key of Incident: severity
2.3 Incident['severity'] allows: critical
2.3 getField: major 1
2.4 ids: [ 'INC-1001', 'INC-1002', 'INC-1003', 'INC-1004', 'INC-1005' ]
2.4 latencies: [ 123, 412, 87 ]
2.4 oldest first: [ 'INC-1004', 'INC-1003', 'INC-1001', 'INC-1002', 'INC-1005' ]
```

The `TRY` lines give:

```
TS2345: Argument of type 'readonly Incident[]' is not assignable to parameter of type 'readonly { latencyMs: number; }[]'.
  Property 'latencyMs' is missing in type 'Incident' but required in type '{ latencyMs: number; }'.
TS2322: Type '"sev"' is not assignable to type 'keyof Incident'.
TS2345: Argument of type '"priority"' is not assignable to parameter of type 'keyof Incident'.
```

`sortBy` copies the array (`[...items]`) before sorting, because `sort` changes the array in place and `items` is `readonly`.

## 3. Generic types: `Result<T, E>` and `Page<T>` (code-along 3)

Type aliases and interfaces take type parameters too. You write the shape once and fill in the types where it's used.

**`Result<T, E>`** is a discriminated union (Session 04): `{ ok: true; value: T } | { ok: false; error: E }`. A function that can fail returns a `Result` instead of throwing, and the caller **must** check `ok` before reading `value`:

- `findIncident('INC-1002').value` is an error (`TS2339: Property 'value' does not exist on type 'Result<Incident, string>'`), because the result might be the failure branch.
- After `if (result.ok)`, TypeScript has narrowed `result` to the success branch and `result.value` is an `Incident`.

The helpers `ok<T>(value): Result<T, never>` and `err<E>(error): Result<never, E>` build each branch. `never` is the type with no values, so `Result<Incident, never>` fits wherever a `Result<Incident, string>` is expected.

**`Page<T>`** is a generic interface for one page of anything. `paginate(incidents, 2, 2)` returns `Page<Incident>`; `paginate(checks, 1, 2)` returns `Page<HealthCheck>`. Same code, different types.

**Generic types compose.** `Result<Page<Incident>, string>` is "a page of incidents, or an error message". The lab's `list` returns `Result<Page<T>, RepoError>`.

### Walkthrough step 3 code

```ts
import { checks, incidents, type Incident } from './helpers/incidents.js';

// STEP 3.1 — a generic type alias: success carries a T, failure carries an E.
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

// STEP 3.2 — use it: the caller must check ok before touching value.
function findIncident(id: string): Result<Incident, string> {
  const found = incidents.find((incident) => incident.id === id);
  return found ? ok(found) : err(`no incident with id ${id}`);
}

for (const id of ['INC-1002', 'INC-9999']) {
  const result = findIncident(id);
  if (result.ok) {
    console.log('3.2 found:', result.value.id, result.value.severity);
  } else {
    console.log('3.2 error:', result.error);
  }
}

// STEP 3.3 — a generic interface: one page of any kind of item.
interface Page<T> {
  readonly items: readonly T[];
  readonly page: number; // 1-based
  readonly pageSize: number;
  readonly total: number;
  readonly hasNext: boolean;
}

function paginate<T>(
  items: readonly T[],
  page: number,
  pageSize: number,
): Page<T> {
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page,
    pageSize,
    total: items.length,
    hasNext: start + pageSize < items.length,
  };
}

const page2 = paginate(incidents, 2, 2); // Page<Incident>
console.log(
  '3.3 page 2:',
  page2.items.map((i) => i.id),
  'hasNext:',
  page2.hasNext,
);
const page3 = paginate(incidents, 3, 2);
console.log(
  '3.3 page 3:',
  page3.items.map((i) => i.id),
  'hasNext:',
  page3.hasNext,
);
const checkPage = paginate(checks, 1, 2); // Page<HealthCheck>
console.log(
  '3.3 checks:',
  checkPage.items.map((c) => c.service),
  'total:',
  checkPage.total,
);

// STEP 3.4 — generic types compose: a Result whose value is a Page.
function listIncidents(
  page: number,
  pageSize: number,
): Result<Page<Incident>, string> {
  if (page < 1 || pageSize < 1)
    return err('page and pageSize must be at least 1');
  return ok(paginate(incidents, page, pageSize));
}
const listed = listIncidents(0, 2);
console.log('3.4', listed.ok ? listed.value.total : listed.error);
```

Output:

```
3.2 found: INC-1002 critical
3.2 error: no incident with id INC-9999
3.3 page 2: [ 'INC-1003', 'INC-1004' ] hasNext: true
3.3 page 3: [ 'INC-1005' ] hasNext: false
3.3 checks: [ 'checkout-api', 'inventory-api' ] total: 3
3.4 page and pageSize must be at least 1
```

## 4. Generic classes, inference failures and defaults (code-along 4)

### A generic class

A class takes type parameters after its name: `class TtlCache<K, V>`. They're fixed per **instance**: a `TtlCache<string, Incident>` only accepts string keys and incident values, and `get` returns `Incident | undefined`. In the code-along you turn a class that only cached incidents into a generic one by replacing `string` with `K` and `Incident` with `V`.

The cache takes its clock as a constructor argument (`now: () => number`) instead of calling `Date.now()`, so the code-along (and any test) controls time with a fake clock.

`#entries` is a JavaScript private field: only code inside the class can reach it. TypeScript's own `private` keyword is Session 09.

### When inference has nothing to go on

TypeScript infers type arguments from **values**. When no value mentions a type parameter, it has nothing to infer from:

| Code                          | Inferred type                | Consequence                                                                                                                                                                   |
| ----------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `new TtlCache(60_000, clock)` | `TtlCache<unknown, unknown>` | `get(…)` returns `unknown`: `.title` is an error (`Property 'title' does not exist on type '{}'`; `{}` is what's left of `unknown` after `?.` removes `null` and `undefined`) |
| `new Map()`                   | `Map<any, any>`              | Worse: anything goes, silently. `loose.set(42, 'not an incident')` compiles.                                                                                                  |
| `new Map<string, Incident>()` | `Map<string, Incident>`      | `strict.set(42, …)` is `TS2345: Argument of type 'number' is not assignable to parameter of type 'string'.`                                                                   |

**Rule:** when you create an empty generic container (`new Map()`, `new Set()`, `new TtlCache(…)`, `[]`), give the type arguments yourself.

### Default type parameters

A type parameter can have a **default**, used when you don't supply one (and inference doesn't find one):

```ts
type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };

Result<number>; // Result<number, Error>
Result<Incident, 'not-found'>; // a different E when you need one
```

Without the default, `Result<number>` is `TS2314: Generic type 'Result' requires 2 type argument(s).` Parameters with defaults must come after those without.

### Walkthrough step 4 code

```ts
import { incidents, type Incident } from './helpers/incidents.js';

// STEP 4.1 — a generic class: K and V are fixed when you create an instance.
class TtlCache<K, V> {
  readonly #entries = new Map<K, { value: V; expiresAt: number }>();
  readonly ttlMs: number;
  readonly now: () => number;

  constructor(ttlMs: number, now: () => number) {
    this.ttlMs = ttlMs;
    this.now = now;
  }

  set(key: K, value: V): void {
    this.#entries.set(key, { value, expiresAt: this.now() + this.ttlMs });
  }

  get(key: K): V | undefined {
    const entry = this.#entries.get(key);
    if (entry === undefined) return undefined;
    if (this.now() >= entry.expiresAt) {
      this.#entries.delete(key);
      return undefined;
    }
    return entry.value;
  }
}

let fakeNow = 0; // a fake clock, so the output never depends on the real time
const clock = (): number => fakeNow;

const byId = new TtlCache<string, Incident>(60_000, clock);
const sample = incidents[1];
if (sample) byId.set(sample.id, sample);
console.log('4.1 cached:', byId.get('INC-1002')?.title);
fakeNow = 60_000;
console.log('4.1 after 60 s:', byId.get('INC-1002'));

// STEP 4.2 — new Map() with no arguments is Map<any, any>: anything goes, silently.
const loose = new Map();
loose.set(42, 'not an incident');
const strict = new Map<string, Incident>(); // say what you mean
console.log('4.2 loose size:', loose.size, 'strict size:', strict.size);

// STEP 4.3 — a default type parameter: E is Error unless you say otherwise.
type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };

function parseTtl(text: string): Result<number> {
  const ms = Number(text);
  if (!Number.isInteger(ms) || ms <= 0) {
    return {
      ok: false,
      error: new Error(`TTL must be a positive whole number, got '${text}'`),
    };
  }
  return { ok: true, value: ms };
}

type Lookup = Result<Incident, 'not-found'>; // a different E when you need one

function lookup(id: string): Lookup {
  const found = incidents.find((incident) => incident.id === id);
  return found ? { ok: true, value: found } : { ok: false, error: 'not-found' };
}

for (const text of ['30000', '30s']) {
  const parsed = parseTtl(text);
  console.log('4.3', parsed.ok ? parsed.value : parsed.error.message);
}
const miss = lookup('INC-9999');
console.log('4.3 lookup:', miss.ok ? miss.value.id : miss.error);
```

Output:

```
4.1 cached: Card authorisations failing
4.1 after 60 s: undefined
4.2 loose size: 1 strict size: 0
4.3 30000
4.3 TTL must be a positive whole number, got '30s'
4.3 lookup: not-found
```

## 5. The lab's design in one picture

```
Repository<T extends Entity>             the contract (interface)
  get(id)        → Result<T, RepoError>
  list(query?)   → Result<Page<T>, RepoError>
  save(item)     → T
  remove(id)     → Result<T, RepoError>
        ▲ implements
InMemoryRepository<T extends Entity>     one implementation (a Map inside)
        │
        ├── new InMemoryRepository<Incident>(…)
        └── new InMemoryRepository<Runbook>(…)    same code, different T
```

- `T extends Entity` (`{ readonly id: string }`) is what lets the class write `item.id`.
- `ListQuery<T>` uses `sortBy?: keyof T`, so each repository only accepts its own field names.
- `whereEquals<T, K extends keyof T>(key: K, value: T[K])` builds a filter whose value must match the field's type. TypeScript even infers `T` from where the filter is used: in `incidents.list({ filter: whereEquals('status', 'open') })`, the `filter` slot expects `(item: Incident) => boolean`, so `T = Incident`.
- A class that `implements` a generic interface must repeat the constraint: `class InMemoryRepository<T extends Entity> implements Repository<T>`. Without it: `TS2344: Type 'T' does not satisfy the constraint 'Entity'.`

**Stable sorting.** `Array.prototype.sort` is stable (since ES2019): items that compare equal stay in their original order. To sort descending, multiply the comparison by `-1`; reversing the sorted array would reverse the ties too.

---

## Recall questions

1. Why is `function first(items: any[]): any` worse than `function first<T>(items: readonly T[]): T | undefined`?
2. In `first(incidents)`, where does `T` come from? How would you pass it explicitly?
3. What does `T extends { latencyMs: number }` allow inside the function, and what does it forbid at the call site?
4. What is `keyof Incident`? What is `Incident['severity']`?
5. Why does `pluck<T, K extends keyof T>(items: readonly T[], key: K)` return `T[K][]` and not `unknown[]`?
6. You must check `result.ok` before reading `result.value`. Which TypeScript feature makes that rule enforceable?
7. What type does `new Map()` have? What about `new TtlCache(60_000, clock)`? How do you fix both?
8. What does `E = Error` in `Result<T, E = Error>` do?
9. Why must `InMemoryRepository<T>` say `T extends Entity` when the interface already does?
10. Do type parameters exist at runtime?

<details><summary>Answers</summary>

1. `any` switches checking off: the caller gets `any` back, so typos and wrong types pass. With `<T>`, the caller gets their own type back, fully checked.
2. It's inferred from the argument: `incidents` is `readonly Incident[]`, so `T = Incident`. Explicitly: `first<Incident>(incidents)`.
3. Inside, you can read `item.latencyMs` as a number. At the call site, any type without a numeric `latencyMs` is rejected. The caller still gets their full type back.
4. `keyof Incident` is the union of its property names (`'id' | 'service' | …`). `Incident['severity']` is the type of that property: `'critical' | 'major' | 'minor'`.
5. `K` is the exact key passed (for example `'id'`), and `T[K]` is that property's type, so `pluck(incidents, 'id')` is `string[]`, ready to use without narrowing.
6. `Result` is a discriminated union on `ok` (Session 04). `value` exists only on the `ok: true` branch, so TypeScript requires narrowing first.
7. `Map<any, any>` and `TtlCache<unknown, unknown>`: no argument mentions the type parameters, so there's nothing to infer from. Give them explicitly: `new Map<string, Incident>()`, `new TtlCache<string, Incident>(60_000, clock)`.
8. It's a default: `Result<number>` means `Result<number, Error>`. You can still write `Result<Incident, 'not-found'>`.
9. The class's own `T` is a new type parameter. Without the constraint it could be anything, so it doesn't satisfy `Repository<T extends Entity>` (`TS2344`) and `item.id` isn't allowed.
10. No. They're erased like all types. You can't test `T` at runtime.

</details>
