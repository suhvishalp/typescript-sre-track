# Session 04 study notes · Union types and safe narrowing

[Session lab](README.md)

These notes follow the code-along in order. Each section has the idea, then the finished code from the walkthrough so you can catch up or revise. Outputs are from macOS; they're the same on Linux and Windows unless noted. Compiler errors are shown without file positions, because line numbers depend on how you laid out your file.

---

## 1. Literal types and unions (code-along 1, step 1.1)

A **literal type** is a type with exactly one value: `'critical'`, `503`, `true`. On its own that isn't useful. Joined with `|` into a **union**, it describes a fixed set of allowed values, like an enum in other languages, with no runtime code at all:

```ts
type Severity = 'critical' | 'major' | 'minor';
type IncidentStatus = 'open' | 'acknowledged' | 'mitigated' | 'resolved';
```

A union can also join different types: `number | string`, `HealthCheck | null`, `AlertPayload | ProbePayload`. Read `|` as **"or"**: a value of type `A | B` is an `A` or a `B`.

| You write                    | The checker allows                 | The checker rejects                     |
| ---------------------------- | ---------------------------------- | --------------------------------------- |
| `let s: Severity`            | `'critical'`, `'major'`, `'minor'` | `'warning'`, `'Critical'`, any `string` |
| `let t: number \| string`    | `5000`, `'30s'`                    | `true`, `undefined`                     |
| `let x: 'ok' \| 'slow' \| 0` | exactly those three values         | everything else                         |

A value that isn't in the union is an error:

```
error TS2322: Type '"closed"' is not assignable to type 'IncidentStatus'.
```

**`const` keeps literals, `let` widens them.** Hover in the editor: `const fixed = 'critical'` has type `'critical'` (it can never change), but `let loose = 'critical'` has type `string` (you might assign another string later). That's called **widening**. It matters when you build an object in a variable and return it later: `const next = { status: 'mitigated' }` has `status: string`, which is not an `IncidentStatus`. Annotate the variable, or build the object where its type is known (in a `return`, or as an argument).

**Type alias, not interface.** Only `type` can name a union. An `interface` always describes one object shape.

## 2. Intersections (step 1.2)

An **intersection** `A & B` has every property of `A` **and** every property of `B`. Use it to add fields to an existing type without copying it:

```ts
type EscalatedIncident = Incident & { escalatedTo: string };
```

Leave out `escalatedTo` and the checker says which part is missing:

```
error TS2322: Type '{ id: string; service: string; severity: "critical"; status: "open"; }' is not assignable to type 'EscalatedIncident'.
  Property 'escalatedTo' is missing in type '{ id: string; service: string; severity: "critical"; status: "open"; }' but required in type '{ escalatedTo: string; }'.
```

|         | Union `A \| B`                                      | Intersection `A & B`                                          |
| ------- | --------------------------------------------------- | ------------------------------------------------------------- |
| Means   | an `A` **or** a `B`                                 | an `A` **and** a `B` at the same time                         |
| Value   | has the properties of one of them                   | has the properties of both                                    |
| You can | use only what they have in common, until you narrow | use everything from both                                      |
| Typical | states, events, results, "one of these inputs"      | adding fields to a type: `Incident & { escalatedTo: string }` |

Intersecting two incompatible things gives `never` (no value can be both): `'ok' & 'slow'` is `never`.

## 3. Narrowing (steps 1.3 to 1.5)

With a union, TypeScript only lets you use what **every** member has. To use the rest, you **narrow**: write an ordinary runtime check, and the checker follows your `if`, `return` and `switch` statements and works out a more precise type on each line. This is called **control-flow analysis**.

| Check                           | Narrows                                                                       | Use it for                         |
| ------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------- |
| `typeof x === 'string'`         | primitives: `string`, `number`, `boolean`, `undefined`, `object`, `function`… | `number \| string` config values   |
| `x instanceof Error`            | to a class                                                                    | caught errors, `Date`, `URL`       |
| `'alertname' in x`              | to the union members that have that property                                  | object shapes without a shared tag |
| `x.kind === 'down'`             | to the member with that literal                                               | discriminated unions (section 4)   |
| `x === undefined`, `x !== null` | removes `undefined` / `null`                                                  | optional values (section 6)        |
| `isHealthCheck(x)`              | to whatever the predicate says                                                | your own checks (section 5)        |

### `typeof` (step 1.3)

A timeout from config can be a number of milliseconds or a string like `'30s'`:

```ts
function toMs(timeout: number | string): number {
  if (typeof timeout === 'number') {
    return timeout; // here timeout is number
  }
  // here timeout is string: the number case has already returned
  if (timeout.endsWith('ms')) return Number(timeout.slice(0, -2));
  if (timeout.endsWith('s')) return Number(timeout.slice(0, -1)) * 1000;
  return Number(timeout);
}
console.log('1.3', toMs(5000), toMs('30s'), toMs('250ms'));
```

Before the check, `timeout` is still `number | string`, and numbers have no `endsWith`:

```
error TS2339: Property 'endsWith' does not exist on type 'string | number'.
  Property 'endsWith' does not exist on type 'number'.
```

Watch out: `typeof null` is `'object'`, and `typeof []` is `'object'` too.

### `instanceof` (step 1.4)

Anything can be thrown in JavaScript, not just `Error` objects. With `strict` on, a `catch` variable is `unknown`, so you must narrow before reading `.message`:

```ts
function describeFailure(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`; // here error is Error
  }
  if (typeof error === 'string') {
    return `thrown string: ${error}`;
  }
  return `unknown failure: ${JSON.stringify(error)}`;
}

try {
  JSON.parse('{oops');
} catch (error) {
  console.log('1.4', describeFailure(error));
}
console.log('1.4', describeFailure('connection reset'));
console.log('1.4', describeFailure({ code: 503 }));
```

`instanceof` only works with classes (things that exist at runtime). You can't write `x instanceof HealthCheck` for an interface: interfaces are erased.

### `in` (step 1.5)

Two webhook payloads with no shared tag field. Check for a property only one of them has:

```ts
interface AlertPayload {
  alertname: string;
  labels: { service: string };
}
interface ProbePayload {
  probe: string;
  latencyMs: number;
}

function summarise(payload: AlertPayload | ProbePayload): string {
  if ('alertname' in payload) {
    return `alert ${payload.alertname} on ${payload.labels.service}`; // AlertPayload
  }
  return `probe ${payload.probe} took ${payload.latencyMs} ms`; // ProbePayload
}
```

### Code-along 1 output

```
1.1 major acknowledged
1.2 INC-1001 escalated to payments-core
1.3 5000 30000 250
1.4 SyntaxError: Expected property name or '}' in JSON at position 1 (line 1 column 2)
1.4 thrown string: connection reset
1.4 unknown failure: {"code":503}
1.5 alert HighErrorRate on checkout-api
1.5 probe inventory-api took 412 ms
```

## 4. Discriminated unions and exhaustive switches (code-along 2)

### The problem: a bag of optionals

```ts
interface LooseResult {
  kind: string;
  latencyMs?: number;
  sloMs?: number;
  status?: number;
  afterMs?: number;
}
const nonsense: LooseResult = { kind: 'dwon', latencyMs: 87 }; // typo, wrong fields: no error
```

Every field is optional, so a "down" result without a status compiles, and every read gives `number | undefined`, so you write `if (x.status !== undefined)` everywhere, forever.

### The fix: one variant per case

```ts
type CheckResult =
  | { kind: 'ok'; latencyMs: number }
  | { kind: 'slow'; latencyMs: number; sloMs: number }
  | { kind: 'down'; status: number }
  | { kind: 'timeout'; afterMs: number };
```

This is a **discriminated union** (also called a tagged union). Three ingredients:

1. A union of object types.
2. A shared property (the **discriminant**, here `kind`) with a **different literal type** in each member.
3. Each member carries **only its own fields**, and they are required.

Reading a field before checking `kind` is an error, because not every variant has it:

```
error TS2339: Property 'latencyMs' does not exist on type 'CheckResult'.
  Property 'latencyMs' does not exist on type '{ kind: "down"; status: number; }'.
```

Mixing fields from different variants is an error too:

```
error TS2353: Object literal may only specify known properties, and 'latencyMs' does not exist in type '{ kind: "down"; status: number; }'.
```

### `switch` and `assertNever`

```ts
function assertNever(value: never): never {
  throw new Error(`unexpected value: ${JSON.stringify(value)}`);
}

function describe(result: CheckResult): string {
  switch (result.kind) {
    case 'ok':
      return `OK (${result.latencyMs} ms)`;
    case 'slow':
      return `SLOW (${result.latencyMs} ms, SLO ${result.sloMs} ms)`;
    case 'down':
      return `DOWN (HTTP ${result.status})`;
    case 'timeout':
      return `TIMEOUT (no answer after ${result.afterMs} ms)`;
    default:
      return assertNever(result); // every kind handled, so result is never here
  }
}

const results: CheckResult[] = [
  { kind: 'ok', latencyMs: 123 },
  { kind: 'slow', latencyMs: 412, sloMs: 300 },
  { kind: 'down', status: 503 },
  { kind: 'timeout', afterMs: 5000 },
];
for (const result of results) {
  console.log('2.3', describe(result));
}
```

Output:

```
2.0 accepted without complaint: {"kind":"dwon","latencyMs":87}
2.3 OK (123 ms)
2.3 SLOW (412 ms, SLO 300 ms)
2.3 DOWN (HTTP 503)
2.3 TIMEOUT (no answer after 5000 ms)
```

**Why `assertNever` works.** Each `case` removes one variant from the type of `result`. After all four, nothing is left: the type is `never`, the type with no values. `assertNever` accepts only `never`, so the call compiles. Add a fifth variant, `{ kind: 'degraded'; errorRate: number }`, and `result` in the `default` branch is now that variant, which isn't `never`:

```
error TS2345: Argument of type '{ kind: "degraded"; errorRate: number; }' is not assignable to parameter of type 'never'.
```

The compiler gives you a to-do list of every `switch` that needs updating. At runtime, `assertNever` throws if a value the types didn't expect ever arrives (for example from old data).

Without the `default` branch you still get an error when a case is missing, but a vaguer one, and only because the function must return a `string`:

```
error TS2366: Function lacks ending return statement and return type does not include 'undefined'.
```

`assertNever` names the missing variant and works in functions that return nothing, too.

## 5. Custom type predicates (code-along 3)

Data from outside (`JSON.parse`, HTTP bodies, files) has no type you can trust. `JSON.parse` returns `any`, which switches checking off. Store it as `unknown` instead, so the checker makes you look before you use it.

A **type predicate** is a function that returns `boolean` at runtime, with a return type `value is X` that tells the checker what `true` means:

```ts
export interface HealthCheck {
  service: string;
  status: number;
  latencyMs: number;
}

const body =
  '[{"service":"checkout-api","status":200,"latencyMs":123},' +
  '{"service":"inventory-api","status":"200"},' +
  'null,' +
  '{"service":"payments-api","status":503,"latencyMs":87}]';

const data: unknown = JSON.parse(body);

function isHealthCheck(value: unknown): value is HealthCheck {
  if (typeof value !== 'object' || value === null) return false; // typeof null is 'object'!
  return (
    'service' in value &&
    typeof value.service === 'string' &&
    'status' in value &&
    typeof value.status === 'number' &&
    'latencyMs' in value &&
    typeof value.latencyMs === 'number'
  );
}
```

How the body narrows, step by step:

| After                                                    | `value` is                            |
| -------------------------------------------------------- | ------------------------------------- |
| (start)                                                  | `unknown`                             |
| `typeof value !== 'object' \|\| value === null` returned | `object`                              |
| `'service' in value`                                     | `object & Record<"service", unknown>` |
| `typeof value.service === 'string'`                      | `value.service` is `string`           |

Use it in an `if`, or in `filter`:

```ts
const first: unknown = Array.isArray(data) ? data[0] : undefined;
if (isHealthCheck(first)) {
  console.log('3.2', first.service, first.latencyMs, 'ms');
}

if (Array.isArray(data)) {
  const checks = data.filter(isHealthCheck); // HealthCheck[]
  console.log('3.3 kept', checks.length, 'of', data.length);
  for (const check of checks) {
    console.log('3.3', check.service.padEnd(14), check.status);
  }
}
```

Change the return type to plain `boolean` and the checker no longer learns anything from the call:

```
error TS18046: 'first' is of type 'unknown'.
```

**A predicate is a promise.** The checker doesn't verify the body. `function isHealthCheck(value: unknown): value is HealthCheck { return true; }` compiles, and then lies to every caller. Keep predicates small and test them.

### Assertion functions

An **assertion function** throws instead of returning `false`. If it returns, the value is narrowed for the rest of the block:

```ts
function assertHealthCheck(value: unknown): asserts value is HealthCheck {
  if (!isHealthCheck(value)) {
    throw new Error(`not a health check: ${JSON.stringify(value)}`);
  }
}

const second: unknown = Array.isArray(data) ? data[1] : undefined;
try {
  assertHealthCheck(second);
  console.log('3.4', second.service); // only reached if the assertion passed
} catch (error) {
  console.log('3.4', error instanceof Error ? error.message : error);
}
```

Output of code-along 3:

```
3.2 checkout-api 123 ms
3.3 kept 2 of 4
3.3 checkout-api   200
3.3 payments-api   503
3.4 not a health check: {"service":"inventory-api","status":"200"}
```

|             | Type predicate `value is X`              | Assertion function `asserts value is X` |
| ----------- | ---------------------------------------- | --------------------------------------- |
| Returns     | `true` / `false`                         | nothing; throws on failure              |
| Narrows     | inside the `if` (or the `filter` result) | everything after the call               |
| Use it when | bad input is expected: skip it, count it | bad input is a bug: stop                |

For bigger shapes, writing predicates by hand gets tedious. Session 11 uses a schema library (Zod) that generates the check and the type together.

## 6. `null` and `undefined` guards (code-along 4)

With `strict` on, `null` and `undefined` are not part of other types. An optional property `p95Ms?: number` has type `number | undefined`, and you must deal with the `undefined` before using it:

```
error TS18048: 'summary.p95Ms' is possibly 'undefined'.
```

| Tool                    | Example                      | What it does                                                                              |
| ----------------------- | ---------------------------- | ----------------------------------------------------------------------------------------- |
| An explicit check       | `if (x !== undefined) { … }` | Narrows `x` inside the block. Clearest; use it when you need a branch.                    |
| `== null`               | `if (x == null) return;`     | The one place `==` is idiomatic: true for both `null` and `undefined`.                    |
| Optional chaining `?.`  | `summary.lastError?.message` | If the left side is `null`/`undefined`, the whole thing is `undefined` instead of a crash |
| Nullish coalescing `??` | `p95Ms ?? 'no data'`         | The right side only when the left is `null` or `undefined`                                |
| `\|\|`                  | `p95Ms \|\| 'no data'`       | The right side for **any falsy** value: `0`, `''`, `false`, `NaN` too                     |
| Truthiness `if (x)`     | `if (summary.p95Ms)`         | Also skips `0` and `''`. A bug for numbers and strings that can be empty or zero.         |
| Non-null assertion `!`  | `found!.service`             | Tells the checker "trust me". No runtime check. A smell.                                  |

```ts
interface ServiceSummary {
  service: string;
  p95Ms?: number; // undefined when we have no data yet
  lastError?: { message: string; at: string };
}

const summaries: ServiceSummary[] = [
  { service: 'checkout-api', p95Ms: 0 }, // served from cache: 0 ms is a real value
  {
    service: 'inventory-api',
    p95Ms: 412,
    lastError: { message: 'pool exhausted', at: '2026-12-16T09:00:04.000Z' },
  },
  { service: 'payments-api' }, // no data yet
];

for (const summary of summaries) {
  if (summary.p95Ms !== undefined) {
    console.log('4.1', summary.service, 'p95', summary.p95Ms.toFixed(0), 'ms');
  } else {
    console.log('4.1', summary.service, 'no data');
  }
}

for (const summary of summaries) {
  const message = summary.lastError?.message;
  console.log('4.2', summary.service, 'last error:', message ?? 'none');
}

for (const summary of summaries) {
  const withOr = summary.p95Ms || 'no data';
  const withNullish = summary.p95Ms ?? 'no data';
  console.log(
    '4.3',
    summary.service.padEnd(14),
    'with ||:',
    withOr,
    ' with ??:',
    withNullish,
  );
}

function p95For(service: string): string {
  const found = summaries.find((summary) => summary.service === service);
  if (found === undefined) return `${service}: not monitored`;
  return `${service}: ${found.p95Ms ?? 'no data'}`;
}
console.log('4.4', p95For('inventory-api'));
console.log('4.4', p95For('search-api'));
```

Output:

```
4.1 checkout-api p95 0 ms
4.1 inventory-api p95 412 ms
4.1 payments-api no data
4.2 checkout-api last error: none
4.2 inventory-api last error: pool exhausted
4.2 payments-api last error: none
4.3 checkout-api   with ||: no data  with ??: 0
4.3 inventory-api  with ||: 412  with ??: 412
4.3 payments-api   with ||: no data  with ??: no data
4.4 inventory-api: 412
4.4 search-api: not monitored
```

Look at the `4.3` line for `checkout-api`: `||` reports "no data" for a service that answered in 0 ms. On a dashboard, that's a healthy service shown as missing.

**The `!` smell.** `summaries.find(…)!.service` compiles: `!` removes `undefined` from the type. But nothing checks at runtime:

```
TypeError: Cannot read properties of undefined (reading 'service')
```

`!` is a claim you make without proof. Prefer a check (`if (found === undefined) …`) that handles the case. typescript-eslint's stricter rule sets flag `!` for this reason.

---

## Recall questions

1. What's the difference between `type A = 'ok' | 'slow'` and `type B = string`?
2. `const a = 'major'` and `let b = 'major'`: what types does the checker give them, and why?
3. What does `Incident & { escalatedTo: string }` require of a value?
4. Name four ways to narrow a union, and what each is for.
5. What three things make a union "discriminated"?
6. Why does `assertNever(result)` compile when every case is handled, and fail when one is missing?
7. What does the return type `value is HealthCheck` add that `boolean` doesn't?
8. Why must `isHealthCheck` check `value === null` after `typeof value === 'object'`?
9. `latencyMs || 'no data'` vs `latencyMs ?? 'no data'` for a latency of 0: what does each give?
10. What does `found!.service` do at runtime when `found` is `undefined`?

<details><summary>Answers</summary>

1. `A` allows only the two strings `'ok'` and `'slow'`; `B` allows any string. A typo like `'slwo'` is an error for `A` and fine for `B`.
2. `a` is `'major'` (a `const` can't change, so the literal is kept). `b` is `string` (a `let` can be reassigned, so the literal is widened).
3. Every property of `Incident` and also `escalatedTo: string`.
4. `typeof` for primitives, `instanceof` for classes such as `Error`, `in` for object shapes without a shared tag, `===` on a discriminant for discriminated unions. Also `!== undefined` / `!== null`, and your own type predicates.
5. A union of object types; a shared property in every member; a different literal type for that property in each member.
6. Each `case` removes one variant. With all handled, `result` is `never` in the `default` branch, which `assertNever(value: never)` accepts. With one missing, `result` is that variant, which isn't assignable to `never`: `TS2345`.
7. It tells the checker that when the function returns `true`, the argument is a `HealthCheck`, so the value is narrowed in the `if` or the `filter` result.
8. Because `typeof null` is `'object'`. Without the check, `'service' in null` would throw at runtime.
9. `||` gives `'no data'` (0 is falsy). `??` gives `0` (only `null` and `undefined` fall back).
10. It throws `TypeError: Cannot read properties of undefined (reading 'service')`. `!` only changes the type; it adds no check.

</details>
