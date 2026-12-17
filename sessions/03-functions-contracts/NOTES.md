# Session 03 study notes · Functions and data contracts

[Session lab](README.md)

These notes follow the code-along in order. Each section has the idea, then the finished code from the walkthrough so you can catch up or revise. Error messages are exactly what `npm run typecheck` prints; line numbers depend on your file, so they're left out.

---

## 1. A signature is a contract

A function signature is a promise in two directions:

| Part of the signature    | Promise to the **caller**                 | Promise to the **function body**            |
| ------------------------ | ----------------------------------------- | ------------------------------------------- |
| `(errors: number, …)`    | "Pass a number here, or it won't compile" | "`errors` is a number; no need to check it" |
| `: number` (return type) | "You get a number back; use it as one"    | "Every path must return a number"           |
| `severity?: Severity`    | "You may leave this out"                  | "It may be `undefined`; handle that"        |

Once the signature is written, the checker enforces it at **every** call site, in every file. That's what makes functions safe to reuse and refactor.

**Annotate parameters always; annotate return types on exported functions.** Parameters can't be inferred (TypeScript would make them `any`, which `strict` forbids). Return types _can_ be inferred, but writing them on exported functions catches mistakes inside the function (a missing `return`) at the function, not at some distant caller.

## 2. Typed functions (code-along 1)

### Optional, default, or `| undefined`?

|                        | Signature                         | Can the caller leave it out?                  | Type inside the function |
| ---------------------- | --------------------------------- | --------------------------------------------- | ------------------------ |
| Optional parameter     | `severity?: Severity`             | Yes                                           | `Severity \| undefined`  |
| Default value          | `severity: Severity = 'minor'`    | Yes                                           | `Severity`               |
| Union with `undefined` | `severity: Severity \| undefined` | **No**: must pass something, even `undefined` | `Severity \| undefined`  |

- Optional and default parameters must come **after** the required ones.
- A default value also gives the parameter its type, so `warmupMs = 0` is a `number` without an annotation.
- Passing `undefined` explicitly triggers the default: `pageDefault('x', undefined)` uses `'minor'`.
- Use `| undefined` when you want callers to make a conscious choice ("pass `undefined` if you really mean none").

### Rest parameters

`...oncallers: string[]` collects every remaining argument into a real array. It must be the last parameter. Callers pass separate arguments or spread an array: `notify('#inc', ...rota, 'kim')`. With no extra arguments, the array is empty, never `undefined`.

### Function types

A function is a value, so it can have a named type: `type Formatter = (service: string, latencyMs: number) => string`. Assign an arrow function to a `Formatter` variable and its parameters are typed from context, without annotations. A function with **fewer** parameters is still acceptable (it just ignores the extras); one that returns the **wrong type** isn't.

### Walkthrough step 1 code

```ts
type Severity = 'critical' | 'major' | 'minor';

// STEP 1.1 — typed parameters and a typed return value: the function's contract.
function errorRate(errors: number, total: number): number {
  return total === 0 ? 0 : errors / total;
}
console.log('1.1 error rate', errorRate(12, 4000));

// STEP 1.2 — three ways to say "you may leave this out".
function pageOptional(service: string, severity?: Severity): string {
  return `${service} paged at ${severity ?? 'minor'}`;
}
function pageDefault(service: string, severity: Severity = 'minor'): string {
  return `${service} paged at ${severity}`;
}
function pageExplicit(service: string, severity: Severity | undefined): string {
  return `${service} paged at ${severity ?? 'minor'}`;
}
console.log('1.2', pageOptional('checkout-api'));
console.log('1.2', pageDefault('inventory-api'));
console.log('1.2', pageDefault('payments-api', 'critical'));
console.log('1.2', pageExplicit('payments-api', undefined));

// STEP 1.3 — rest parameters collect any number of arguments into a typed array.
function notify(channel: string, ...oncallers: string[]): string {
  return `${channel} -> ${oncallers.length} on-caller(s): ${oncallers.join(', ')}`;
}
const rota = ['dana', 'lee'];
console.log('1.3', notify('#inc-checkout', 'sam'));
console.log('1.3', notify('#inc-payments', ...rota, 'kim'));
console.log('1.3', notify('#inc-quiet'));

// STEP 1.4 — function types: a function is a value, and its type can have a name.
type Formatter = (service: string, latencyMs: number) => string;

const plain: Formatter = (service, latencyMs) => `${service} ${latencyMs}ms`;
const slack: Formatter = (service, latencyMs) =>
  `:rotating_light: *${service}* p95 ${latencyMs} ms`;

function report(format: Formatter): void {
  console.log('1.4', format('inventory-api', 412));
}
report(plain);
report(slack);
```

Output:

```
1.1 error rate 0.003
1.2 checkout-api paged at minor
1.2 inventory-api paged at minor
1.2 payments-api paged at critical
1.2 payments-api paged at minor
1.3 #inc-checkout -> 1 on-caller(s): sam
1.3 #inc-payments -> 3 on-caller(s): dana, lee, kim
1.3 #inc-quiet -> 0 on-caller(s):
1.4 inventory-api 412ms
1.4 :rotating_light: *inventory-api* p95 412 ms
```

The `TRY` experiments and what the checker says:

| TRY                                               | Error                                                                                                                                                              |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1.1a `errorRate('12', 4000)`                      | `TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.`                                                                               |
| 1.1b `errorRate(12)`                              | `TS2554: Expected 2 arguments, but got 1.`                                                                                                                         |
| 1.1c a path with no `return`                      | `TS2366: Function lacks ending return statement and return type does not include 'undefined'.`                                                                     |
| 1.2a `pageExplicit('payments-api')`               | `TS2554: Expected 2 arguments, but got 1.`                                                                                                                         |
| 1.2b `pageDefault('payments-api', 'urgent')`      | `TS2345: Argument of type '"urgent"' is not assignable to parameter of type 'Severity \| undefined'.`                                                              |
| 1.3 rest parameter first                          | `TS1014: A rest parameter must be last in a parameter list.`                                                                                                       |
| 1.4 `report((service: string) => service.length)` | `TS2345: Argument of type '(service: string) => number' is not assignable to parameter of type 'Formatter'.` / `Type 'number' is not assignable to type 'string'.` |

## 3. Overloads (code-along 2)

When one signature takes a union, the caller gets a union back, even when the caller "knows" which case it asked for:

```ts
const loose = findServiceLoose('checkout-api'); // Service | Service[] | undefined
loose?.team; // TS2339: Property 'team' does not exist on type 'Service | Service[]'.
```

**Overloads** list each way of calling the function, with its own return type, followed by **one implementation**:

```ts
function findService(name: ServiceName): Service | undefined; // overload 1
function findService(predicate: Predicate): Service[]; // overload 2
function findService(
  query: ServiceName | Predicate,
): Service | Service[] | undefined {
  // implementation: must handle every overload
}
```

Rules:

1. Callers see **only the overloads**. The implementation signature is hidden, so a value of type `ServiceName | Predicate` matches neither overload (`TS2769: No overload matches this call.`).
2. The implementation's parameters must accept everything every overload accepts, and its return type must cover every overload's return type. Otherwise: `TS2394: This overload signature is not compatible with its implementation signature.`
3. The checker trusts you inside the implementation: it doesn't check that the string branch really returns a `Service`. Keep implementations short.
4. Overload signatures sit directly above the implementation, and if one is exported, all must be (`TS2383`).

**Use overloads only when the return type depends on the argument.** If the return type is the same either way, an optional parameter or a union parameter is simpler.

The `typeof query === 'string'` check inside is **narrowing**: after it, TypeScript knows `query` is a `ServiceName`. Session 04 covers narrowing properly.

### Walkthrough step 2 code (the part you type)

```ts
function findService(name: ServiceName): Service | undefined;
function findService(predicate: Predicate): Service[];
function findService(
  query: ServiceName | Predicate,
): Service | Service[] | undefined {
  if (typeof query === 'string') {
    return fleet.find((service) => service.name === query);
  }
  return fleet.filter(query);
}

const checkout = findService('checkout-api'); // Service | undefined
const strictSlo = findService((service) => service.sloMs < 300); // Service[]
console.log('2.2 checkout team:', checkout?.team);
console.log(
  '2.2 strict SLO:',
  strictSlo.map((service) => service.name),
);

// STEP 2.5 — when the return type does not depend on the input, skip overloads.
function sloFor(service: ServiceName, warmupMs = 0): number {
  return (findService(service)?.sloMs ?? 300) + warmupMs;
}
console.log('2.5 SLO', sloFor('payments-api'), sloFor('payments-api', 50));
```

Output:

```
2.1 loose result is an array? false
2.2 checkout team: payments-core
2.2 strict SLO: [ 'payments-api' ]
2.5 SLO 250 300
```

`TRY 2.3` (`findService(42)`) shows how the checker reports a failed overload call: it tries each overload in order and tells you why each one failed:

```
error TS2769: No overload matches this call.
  Overload 1 of 2, '(name: ServiceName): Service | undefined', gave the following error.
    Argument of type '42' is not assignable to parameter of type 'ServiceName'.
  Overload 2 of 2, '(predicate: Predicate): Service[]', gave the following error.
    Argument of type 'number' is not assignable to parameter of type 'Predicate'.
```

## 4. Object types, optional fields and `readonly` (code-along 3)

An **object type** lists property names and their types. You can write it inline (`check: { service: string; latencyMs: number }`) or give it a name with `interface` or `type`. Name it as soon as it appears twice.

### Optional fields

`region?: string` means the property may be **missing**. Reading it gives `string | undefined`, so you must handle the missing case:

```ts
noRegion.region.toUpperCase(); // TS18048: 'noRegion.region' is possibly 'undefined'.
noRegion.region?.toUpperCase() ?? '(no region)'; // fine
```

`assignee?: string` ("may be missing") and `assignee: string | undefined` ("must be present, may be undefined") are different: with the second, every object literal must spell out `assignee: undefined`.

### `readonly`

| You write                          | What the checker refuses                                                                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `readonly id: string`              | `incident.id = …` → `TS2540: Cannot assign to 'id' because it is a read-only property.`                                                          |
| `tags: readonly string[]`          | `incident.tags.push(…)` → `TS2339: Property 'push' does not exist on type 'readonly string[]'.` (also `pop`, `splice`, `sort`, index assignment) |
| `readonly tags: readonly string[]` | Both: no new array, and no changes to the old one                                                                                                |

Two things to remember:

1. **`readonly` is shallow.** `readonly owner: { name: string }` stops `incident.owner = …`, but `incident.owner.name = 'lee'` is still allowed. Mark nested properties `readonly` too if they must not change.
2. **`readonly` is compile-time only.** It disappears from the emitted JavaScript, like every other type. Plain JavaScript (or a cast) can still change the object. `Object.freeze` is the runtime equivalent.

To "change" a readonly object, **build a new one** with spread: `{ ...incident, tags: [...incident.tags, 'p95'] }`. The original stays as it was; that's the pattern the lab uses for `assign` and `addTags`.

### Excess property checks

When you assign a **fresh object literal** to a typed variable or parameter, the checker rejects properties the type doesn't have. This catches typos:

```
error TS2561: Object literal may only specify known properties, but 'latencyMS' does not exist in type 'HealthCheck'. Did you mean to write 'latencyMs'?
```

The check only applies to fresh literals. An object stored in a variable first can carry extra properties, because TypeScript is **structural**: an object fits a type if it has at least the required properties. Extra properties are still there at runtime:

```
3.4 accepted checkout-api runtime keys: [ 'service', 'status', 'latencyMs', 'scrapedBy' ]
```

### Walkthrough step 3 code

```ts
// STEP 3.1 — an inline object type: fine once, awkward when repeated.
function describe(check: { service: string; latencyMs: number }): string {
  return `${check.service} answered in ${check.latencyMs} ms`;
}
console.log('3.1', describe({ service: 'checkout-api', latencyMs: 123 }));

// STEP 3.2 — a named object type with an optional field.
interface HealthCheck {
  service: string;
  status: number; // 0 = no response
  latencyMs: number;
  region?: string; // optional: may be missing
}

const eu: HealthCheck = {
  service: 'inventory-api',
  status: 200,
  latencyMs: 412,
  region: 'eu-west-1',
};
const noRegion: HealthCheck = {
  service: 'payments-api',
  status: 503,
  latencyMs: 87,
};
for (const check of [eu, noRegion]) {
  console.log(
    '3.2',
    check.service,
    check.region?.toUpperCase() ?? '(no region)',
  );
}

// STEP 3.3 — readonly: the checker refuses writes after creation.
interface Incident {
  readonly id: string;
  title: string;
  readonly tags: readonly string[];
  readonly owner: { name: string };
}

const incident: Incident = {
  id: 'INC-1001',
  title: 'Checkout p95 above 300 ms',
  tags: ['latency'],
  owner: { name: 'dana' },
};
incident.title = 'Checkout p95 above 300 ms (eu-west-1)'; // allowed: not readonly

// readonly is shallow: the owner object itself is still writable.
incident.owner.name = 'lee';
console.log('3.3', incident.id, incident.owner.name, incident.tags);

// To "change" a readonly field, build a new object with spread.
const retagged: Incident = { ...incident, tags: [...incident.tags, 'p95'] };
console.log('3.3', retagged.tags, 'original still', incident.tags);

// STEP 3.4 — the same extra key is allowed when the object is not a fresh literal:
const scraped = {
  service: 'checkout-api',
  status: 200,
  latencyMs: 123,
  scrapedBy: 'prober-2',
};
const accepted: HealthCheck = scraped;
console.log(
  '3.4 accepted',
  accepted.service,
  'runtime keys:',
  Object.keys(accepted),
);
```

Output:

```
3.1 checkout-api answered in 123 ms
3.2 inventory-api EU-WEST-1
3.2 payments-api (no region)
3.3 INC-1001 lee [ 'latency' ]
3.3 [ 'latency', 'p95' ] original still [ 'latency' ]
3.4 accepted checkout-api runtime keys: [ 'service', 'status', 'latencyMs', 'scrapedBy' ]
```

## 5. Type aliases vs interfaces (code-along 4)

Both can describe an object shape, and for plain objects they're interchangeable: TypeScript compares **shapes**, not names, so a `ProbeAlias` value fits a `ProbeInterface` variable.

| Feature                                       | `interface`                                        | `type` alias                                                                              |
| --------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Object shapes                                 | Yes                                                | Yes                                                                                       |
| Extend another shape                          | `interface B extends A { … }`                      | `type B = A & { … }` (intersection)                                                       |
| Conflicting property when extending           | **Error at the declaration** (`TS2430`)            | No error; the property becomes `never`, and the error appears only when you build a value |
| Declaration merging (reopen and add)          | Yes: two `interface Runbook` blocks merge into one | No: `TS2300: Duplicate identifier`                                                        |
| Unions (`'open' \| 'resolved'`)               | No                                                 | **Yes**                                                                                   |
| Tuples (`[service: ServiceName, ms: number]`) | No                                                 | **Yes**                                                                                   |
| Function types (`(ms: number) => string`)     | Possible but clumsy                                | **Yes**, and readable                                                                     |
| Primitives (`type IncidentId = string`)       | No                                                 | **Yes**                                                                                   |

**A rule of thumb that works:** use an **interface** for object shapes (especially public ones that others might extend); use a **type alias** for everything else: unions, tuples, function types and combinations. Consistency within a codebase matters more than which one you pick.

**Declaration merging** is how libraries let you add to their types (for example adding a field to an Express `Request`, or to Node's `ProcessEnv`). It's also a risk: two unrelated `interface Config` declarations in the same scope silently merge.

### Walkthrough step 4 code

```ts
// STEP 4.1 — the same object shape, written both ways.
type ProbeAlias = { service: string; latencyMs: number };
interface ProbeInterface {
  service: string;
  latencyMs: number;
}

const fromAlias: ProbeAlias = { service: 'checkout-api', latencyMs: 123 };
const fromInterface: ProbeInterface = fromAlias; // same shape, so interchangeable
console.log('4.1', fromInterface.service, fromInterface.latencyMs);

// STEP 4.2 — extending: `extends` for interfaces, `&` (intersection) for aliases.
interface TimedProbe extends ProbeInterface {
  checkedAt: string;
}
type TimedProbeAlias = ProbeAlias & { checkedAt: string };

const timed: TimedProbe = {
  service: 'inventory-api',
  latencyMs: 412,
  checkedAt: '2026-12-16T09:00:00.000Z',
};
const timedToo: TimedProbeAlias = timed;
console.log('4.2', timedToo.service, timedToo.checkedAt);

// STEP 4.3 — conflicts: extends reports them at once; & quietly produces `never`.
type Conflicted = ProbeAlias & { latencyMs: string }; // latencyMs is now string & number = never
// Hover over latencyOf: it returns never. No error until you build a value:
const latencyOf = (probe: Conflicted) => probe.latencyMs;
console.log('4.3 Conflicted compiles; latencyOf is a', typeof latencyOf);

// STEP 4.4 — declaration merging: two interfaces with the same name become one.
interface Runbook {
  url: string;
}
interface Runbook {
  owner: string;
}
const runbook: Runbook = {
  url: 'https://runbooks.example.com/checkout-latency',
  owner: 'payments-core',
};
console.log('4.4', runbook.owner, runbook.url);

// STEP 4.5 — only aliases can name unions, tuples and function types.
type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
type LatencySample = [service: ServiceName, latencyMs: number];
type Classifier = (latencyMs: number) => 'ok' | 'slow';

const samples: LatencySample[] = [
  ['checkout-api', 123],
  ['inventory-api', 412],
];
const classify: Classifier = (latencyMs) => (latencyMs > 300 ? 'slow' : 'ok');
for (const [service, latencyMs] of samples) {
  console.log('4.5', service, classify(latencyMs));
}
```

Output:

```
4.1 checkout-api 123
4.2 inventory-api 2026-12-16T09:00:00.000Z
4.3 Conflicted compiles; latencyOf is a function
4.4 payments-core https://runbooks.example.com/checkout-latency
4.5 checkout-api ok
4.5 inventory-api slow
```

The `TRY` experiments:

| TRY                                                                     | Error                                                                                                                               |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 4.3a `interface SlowProbe extends ProbeInterface { latencyMs: string }` | `TS2430: Interface 'SlowProbe' incorrectly extends interface 'ProbeInterface'.` / `Types of property 'latencyMs' are incompatible.` |
| 4.3b `const broken: Conflicted = { …, latencyMs: 123 }`                 | `TS2322: Type 'number' is not assignable to type 'never'.`                                                                          |
| 4.4 two `type Escalation` declarations                                  | `TS2300: Duplicate identifier 'Escalation'.` (on both lines)                                                                        |

## 6. The lab's design, in one picture

```
model.ts                                   incidents.ts
──────────────────────────────────         ─────────────────────────────────────────────────
type ServiceName, Severity, …  (aliases)   openIncident(id, input: NewIncident, clock = systemClock): Incident
type Clock = () => string      (alias)     assign(incident, assignee, clock = systemClock): Incident   → new object
interface Service, HealthCheck             addTags(incident, ...tags: string[]): Incident               → new object
interface Incident   (readonly id, tags)   formatIncident(incident, { showTags = false, maxTitle = 40 } = {})
interface NewIncident (optional fields)    parseDuration(text: string): number
                                           parseDuration(texts: readonly string[]): number[]
```

Two habits from the lab that pay off later:

- **Inject the clock.** A `Clock` parameter with a default (`clock: Clock = systemClock`) keeps production calls short and makes tests deterministic: tests pass `() => '2026-12-16T09:00:00.000Z'`.
- **Options objects for optional settings.** `formatIncident(incident, { maxTitle: 20 })` reads better than `formatIncident(incident, false, 20)`, and new options don't break existing callers.

---

## Recall questions

1. What's the difference between `severity?: Severity`, `severity: Severity = 'minor'` and `severity: Severity | undefined`, for the caller and inside the function?
2. Why annotate the return type of an exported function, when TypeScript could infer it?
3. What type does a rest parameter `...tags: string[]` have when the caller passes no extra arguments?
4. When should you write overloads instead of a single signature with a union?
5. Why can't a caller pass a `ServiceName | Predicate` value to the overloaded `findService`?
6. `readonly owner: { name: string }`. Can you write `incident.owner.name = 'lee'`? Why?
7. Does `readonly` stop JavaScript from changing the object at runtime?
8. Why is `const h: HealthCheck = { …, latencyMS: 123 }` an error, but assigning a variable with the same extra key isn't?
9. Name two things a type alias can do that an interface can't, and one thing an interface can do that an alias can't.
10. `interface B extends A` vs `type B = A & {…}`: what happens when both declare `latencyMs` with different types?

<details><summary>Answers</summary>

1. Optional: the caller may omit it; inside it's `Severity | undefined`. Default: the caller may omit it; inside it's always `Severity`. `| undefined`: the caller must pass an argument (possibly `undefined`); inside it's `Severity | undefined`.
2. The checker then reports mistakes inside the function (such as a missing `return`, `TS2366`) at the function itself, and the contract can't change by accident when someone edits the body.
3. An empty array, `[]`. Never `undefined`.
4. When the return type depends on which kind of argument is passed. If the return type is the same, use a union or optional parameter instead.
5. Callers only see the overload signatures, and neither accepts the whole union (`TS2769`). The implementation signature is hidden.
6. Yes. `readonly` is shallow: it stops `incident.owner = …`, not changes inside `owner`.
7. No. It's a compile-time check and is erased from the JavaScript. `Object.freeze` is the runtime tool.
8. Excess property checks only apply to fresh object literals, where an unknown key is almost certainly a typo. A variable is checked structurally: it has the required properties, so it fits.
9. Aliases: unions, tuples, function types, names for primitives. Interfaces: declaration merging (reopening to add members).
10. `extends` reports `TS2430` at the interface declaration. The intersection is accepted, but `latencyMs` becomes `never`, and the error appears only when you build a value (`TS2322: Type 'number' is not assignable to type 'never'.`).

</details>
