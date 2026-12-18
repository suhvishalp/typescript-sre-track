#Typescript Revision

# TypeScript concepts: the course in one page

A summary of every TypeScript concept in the 12 sessions, in the order they build on each other. Each concept has a short explanation and a small example. The examples use the course's SRE domain (services, latency, incidents) and all of them compile under the repo's `tsconfig.json`.

Lines marked `// ❌` are what the checker rejects. They are commented out so each example still compiles: uncomment one to see the error.

## Contents

1. [What TypeScript is](#1-what-typescript-is)
2. [Basic types](#2-basic-types)
3. [Functions](#3-functions)
4. [Custom types: objects, aliases and interfaces](#4-custom-types-objects-aliases-and-interfaces)
5. [Literal types, unions and intersections](#5-literal-types-unions-and-intersections)
6. [Narrowing](#6-narrowing)
7. [Modules and declaration files](#7-modules-and-declaration-files)
8. [Structural typing, assertions and `satisfies`](#8-structural-typing-assertions-and-satisfies)
9. [Generics](#9-generics)
10. [Type transformations](#10-type-transformations)
11. [Classes](#11-classes)
12. [Async code and HTTP](#12-async-code-and-http)
13. [Runtime validation](#13-runtime-validation)
14. [Putting it together](#14-putting-it-together)
15. [Concept to session map](#15-concept-to-session-map)

---

## 1. What TypeScript is

_Session 01_

**TypeScript is JavaScript plus a type checker.** You add types, the checker reports mistakes before the code runs, and then the types are removed. What runs is plain JavaScript.

| Tool                   | What it does                                                                   |
| ---------------------- | ------------------------------------------------------------------------------ |
| `tsc`                  | Checks types. With `noEmit: false` it also writes `.js` files.                 |
| `tsx` / `node file.ts` | Runs a `.ts` file directly by stripping the types. It does **not** check them. |
| The editor             | Runs the same checker as you type: red squiggles, hovers, autocomplete.        |

```ts
// JavaScript would run this and print "NaN ms" at 3 a.m.
function describe(latencyMs: number): string {
  return `${latencyMs} ms`;
}

describe(412);
// describe('fast'); // ❌ Argument of type 'string' is not assignable to parameter of type 'number'.
```

> Run `npm run typecheck` (that is, `tsc`) to check. Running a file is not the same as checking it.

---

## 2. Basic types

_Session 02_

### Primitives and inference

You rarely need to write a type on a variable: TypeScript **infers** it from the value. Annotate function parameters and anything that starts empty.

```ts
let service = 'checkout-api'; // inferred: string
const port = 8080; // inferred: 8080 (a const can't change, so the type is the literal)
let healthy: boolean = true; // an annotation is allowed, just not needed here

// service = 42; // ❌ Type 'number' is not assignable to type 'string'.
```

### Arrays and tuples

An **array** holds any number of one type. A **tuple** has a fixed length and a type for each position.

```ts
const samples: number[] = [380, 412, 395];
const services: Array<string> = ['checkout-api', 'payments-api']; // same as string[]

const check: [string, number] = ['payments-api', 200]; // name, status code
const [name, status] = check; // name: string, status: number
```

### `any`, `unknown`, `void`, `never`

| Type      | Meaning                                                                               |
| --------- | ------------------------------------------------------------------------------------- |
| `any`     | Turns the checker off for that value. Avoid it.                                       |
| `unknown` | "Could be anything, check before use." The safe choice for outside data.              |
| `void`    | A function returns nothing useful.                                                    |
| `never`   | A value that can't exist: a function that always throws, or a case that can't happen. |

```ts
const raw: unknown = JSON.parse('{"status":"ok"}');
// raw.status; // ❌ 'raw' is of type 'unknown'.
if (typeof raw === 'object' && raw !== null && 'status' in raw) {
  console.log(raw.status); // allowed after the checks
}

function log(message: string): void {
  console.log(message);
}

function fail(message: string): never {
  throw new Error(message);
}
```

### Strict mode

`"strict": true` in `tsconfig.json` turns on the checks that matter most. The big one is **`strictNullChecks`**: `null` and `undefined` are no longer allowed everywhere, so you must handle them.

```ts
const owners = new Map<string, string>([['checkout-api', 'team-payments']]);
const owner = owners.get('search-api'); // string | undefined

// owner.toUpperCase(); // ❌ 'owner' is possibly 'undefined'.
console.log(owner?.toUpperCase() ?? 'no owner');
```

This repo also turns on `noUncheckedIndexedAccess`: `samples[10]` has type `number | undefined`.

---

## 3. Functions

_Session 03_

### Typed parameters and return types

A function's signature is a **contract**: what it needs and what it gives back.

```ts
function errorRate(errors: number, total: number): number {
  return total === 0 ? 0 : errors / total;
}
```

### Optional, default and rest parameters

```ts
function ping(host: string, timeoutMs = 2000, label?: string): string {
  return `${label ?? host} (timeout ${timeoutMs} ms)`;
}
ping('db-1');
ping('db-1', 500, 'primary');

function average(...values: number[]): number {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}
average(380, 412, 395);
```

### Function types

A type can describe a function, so you can pass functions around safely.

```ts
type Check = (service: string) => boolean;

const isCritical: Check = (service) => service.startsWith('payments');

function runAll(services: string[], check: Check): string[] {
  return services.filter(check);
}
```

### Overloads

Several signatures for one function, when the return type depends on the arguments.

```ts
function parseLimit(value: string): number;
function parseLimit(value: number): number;
function parseLimit(value: string | number): number {
  return typeof value === 'number' ? value : Number.parseInt(value, 10);
}
```

> Prefer a union parameter when one signature is enough. Use overloads when different inputs need different return types.

---

## 4. Custom types: objects, aliases and interfaces

_Session 03_

### Object types

Describe the shape of an object: its fields and their types. `?` marks an optional field and `readonly` stops reassignment.

```ts
type Incident = {
  readonly id: string;
  service: string;
  title: string;
  resolvedAt?: Date; // optional: may be missing
};

const incident: Incident = {
  id: 'INC-1001',
  service: 'checkout-api',
  title: 'p95 over SLO',
};
incident.title = 'p95 over SLO for 10 min'; // fine
// incident.id = 'INC-2'; // ❌ Cannot assign to 'id' because it is a read-only property.
```

### Excess property checks

An object literal with a field the type doesn't have is rejected, which catches typos.

```ts
type Threshold = { service: string; maxMs: number };

// const t: Threshold = { service: 'checkout-api', maxMS: 300 };
// ❌ Object literal may only specify known properties, but 'maxMS' does not exist in type 'Threshold'. Did you mean to write 'maxMs'?
```

### `type` vs `interface`

Both name an object shape. An `interface` can be extended and reopened. A `type` can name **anything**: unions, tuples, functions.

```ts
interface Service {
  name: string;
  tier: number;
}

interface PublicService extends Service {
  url: string;
}

type Status = 'up' | 'down'; // only `type` can do this
```

> The course's rule of thumb: `interface` for object shapes others implement, `type` for everything else. Be consistent within a project.

---

## 5. Literal types, unions and intersections

_Session 04_

### Literal types and unions

A **literal type** is one exact value. A **union** (`|`) means "one of these".

```ts
type Severity = 'critical' | 'major' | 'minor';

function page(severity: Severity): void {
  console.log(`paging for ${severity}`);
}
page('major');
// page('urgent'); // ❌ Argument of type '"urgent"' is not assignable to parameter of type 'Severity'.

type Port = number | string; // either a number or a string
```

> The course uses unions of string literals instead of `enum`. They're simpler, and Node can run them without a build step.

### Intersections

An **intersection** (`&`) means "all of these at once": it combines shapes.

```ts
type Timestamps = { createdAt: Date; updatedAt: Date };
type Owned = { owner: string };

type TrackedService = { name: string } & Timestamps & Owned;

const s: TrackedService = {
  name: 'payments-api',
  owner: 'team-payments',
  createdAt: new Date(),
  updatedAt: new Date(),
};
```

---

## 6. Narrowing

_Session 04_

**Narrowing** means a check in your code tells the checker which member of a union you have.

### `typeof`, `instanceof`, `in` and truthiness

```ts
function formatLimit(limit: number | string): string {
  if (typeof limit === 'number') return `${limit} ms`; // limit: number
  return limit; // limit: string
}

function message(error: unknown): string {
  if (error instanceof Error) return error.message; // error: Error
  return String(error);
}

type HttpCheck = { url: string };
type TcpCheck = { host: string; port: number };

function target(check: HttpCheck | TcpCheck): string {
  if ('url' in check) return check.url; // check: HttpCheck
  return `${check.host}:${check.port}`; // check: TcpCheck
}

function ownerOf(owner: string | null): string {
  if (!owner) return 'unassigned'; // handles null (and '')
  return owner; // owner: string
}
```

### Discriminated unions and exhaustive `switch`

Give each variant a shared literal field, the **discriminant** (here `kind`). A `switch` on it narrows to one variant per case. Assigning to `never` in the `default` makes the compiler tell you when you forget a case.

```ts
type CheckResult =
  | { kind: 'ok'; latencyMs: number }
  | { kind: 'slow'; latencyMs: number; limitMs: number }
  | { kind: 'down'; error: string };

function assertNever(value: never): never {
  throw new Error(`Unhandled case: ${JSON.stringify(value)}`);
}

function summary(result: CheckResult): string {
  switch (result.kind) {
    case 'ok':
      return `ok in ${result.latencyMs} ms`;
    case 'slow':
      return `slow: ${result.latencyMs} ms > ${result.limitMs} ms`;
    case 'down':
      return `down: ${result.error}`;
    default:
      return assertNever(result); // add a 4th kind and this line goes red
  }
}
```

### Custom type predicates and assertion functions

A function that returns `value is T` teaches the checker your own check. An assertion function (`asserts value is T`) throws if the check fails.

```ts
type Severity = 'critical' | 'major' | 'minor';

function isSeverity(value: string): value is Severity {
  return value === 'critical' || value === 'major' || value === 'minor';
}

function assertDefined<T>(
  value: T | undefined,
  name: string,
): asserts value is T {
  if (value === undefined) throw new Error(`${name} is missing`);
}

const input: string = 'major';
if (isSeverity(input)) {
  const s: Severity = input; // narrowed
}

const env: string | undefined = process.env.DEPLOY_ENV ?? 'dev';
assertDefined(env, 'DEPLOY_ENV');
env.toUpperCase(); // env: string from here on
```

---

## 7. Modules and declaration files

_Session 05_

### ES modules, `import type` and `.js` extensions

Each file is a module. With this repo's settings (`NodeNext`), relative imports end in **`.js`** even though the file is `.ts`. Import types with `import type`, so the import disappears from the JavaScript.

```ts
// file: lib/types.ts
export type Severity = 'critical' | 'major' | 'minor';

// file: lib/alerts.ts
import type { Severity } from './types.js';
export function tag(severity: Severity): string {
  return severity.toUpperCase();
}

// file: lib/index.ts  (a "barrel": one place to import from)
export { tag } from './alerts.js';
export type { Severity } from './types.js';
```

### Declaration files (`.d.ts`)

A `.d.ts` file **describes** JavaScript that has no types. It contains only types and `declare` statements, never code.

```ts
// file: vendor/pager.d.ts, next to vendor/pager.js
export type PagerSeverity = 'critical' | 'error' | 'warning' | 'info';
export declare const PAGER_API_VERSION: number;
export declare function triggerPage(
  routingKey: string,
  summary: string,
): { dedupKey: string };
```

For a package with no types at all, use `declare module 'name' { … }`. To add a field to a global type such as `process.env`, use `declare global { … }`.

> A declaration file is a promise. If it describes a function the JavaScript doesn't export, the type check passes and the program crashes at runtime.

---

## 8. Structural typing, assertions and `satisfies`

_Sessions 05 and 06_

### Shapes, not names

TypeScript compares **shapes**. Any value with the right fields fits, whatever it was called.

```ts
type HasName = { name: string };

function hello(service: HasName): string {
  return `hello ${service.name}`;
}

const db = { name: 'db-1', port: 5432 }; // extra fields are fine when it's not a fresh literal
hello(db);
```

### Readonly arrays and `as const`

`readonly T[]` promises a function won't change the array. `as const` makes a value deeply readonly with literal types.

```ts
function p95(samples: readonly number[]): number {
  // samples.sort(); // ❌ Property 'sort' does not exist on type 'readonly number[]'.
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1] ?? 0;
}

const FLEET = ['checkout-api', 'payments-api'] as const; // readonly ['checkout-api', 'payments-api']
type FleetService = (typeof FLEET)[number]; // 'checkout-api' | 'payments-api'
```

### Type assertions vs narrowing

`as` and `!` **tell** the checker what to believe, and it doesn't check. Prefer narrowing, which **proves** it.

```ts
const raw: unknown = JSON.parse('{"maxMs":300}');

const risky = raw as { maxMs: number }; // compiles even if the JSON is wrong

let safeMax = 0;
if (
  typeof raw === 'object' &&
  raw !== null &&
  'maxMs' in raw &&
  typeof raw.maxMs === 'number'
) {
  safeMax = raw.maxMs; // proven
}
```

### `satisfies`

Checks a value against a type **without** widening it, so you keep the exact inferred type.

```ts
type Limits = Record<string, number>;

const limits = { checkout: 300, payments: 500 } satisfies Limits;
limits.checkout; // still known to exist
// limits.search; // ❌ Property 'search' does not exist on type '{ checkout: number; payments: number; }'.
```

---

## 9. Generics

_Session 07_

### Generic functions

A **type parameter** (`<T>`) lets one function work for many types while keeping them linked.

```ts
function first<T>(items: readonly T[]): T | undefined {
  return items[0];
}

const n = first([380, 412]); // number | undefined
const s = first(['db-1', 'db-2']); // string | undefined
```

### Constraints, `keyof` and indexed access

`T extends X` requires `T` to have some shape. `keyof T` is the union of `T`'s keys, and `T[K]` is the type of the field at key `K`.

```ts
function longest<T extends { length: number }>(a: T, b: T): T {
  return a.length >= b.length ? a : b;
}

function pluck<T, K extends keyof T>(item: T, key: K): T[K] {
  return item[key];
}

const svc = { name: 'payments-api', tier: 1 };
const tier = pluck(svc, 'tier'); // number
// pluck(svc, 'owner'); // ❌ Argument of type '"owner"' is not assignable to parameter of type '"name" | "tier"'.
```

### Generic types and defaults

Types take parameters too. `E = Error` is a **default**, used when you don't pass one.

```ts
type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };

type Page<T> = { items: T[]; next?: string };

function parsePort(text: string): Result<number, string> {
  const port = Number(text);
  return Number.isInteger(port)
    ? { ok: true, value: port }
    : { ok: false, error: `bad port: ${text}` };
}

const r = parsePort('8080');
if (r.ok) console.log(r.value); // narrowed by the `ok` discriminant
```

### Generic classes

```ts
class InMemoryStore<T extends { id: string }> {
  private items = new Map<string, T>();

  save(item: T): void {
    this.items.set(item.id, item);
  }

  find(id: string): T | undefined {
    return this.items.get(id);
  }
}

const incidents = new InMemoryStore<{ id: string; title: string }>();
incidents.save({ id: 'INC-1', title: 'disk full' });
```

---

## 10. Type transformations

_Session 08_

**One source of truth, many derived types.** Write the main type once and derive the rest, so they never drift apart.

### Built-in utility types

```ts
type Incident = {
  id: string;
  service: string;
  title: string;
  severity: 'critical' | 'major' | 'minor';
};

type IncidentUpdate = Partial<Omit<Incident, 'id'>>; // every field optional, no id
type IncidentSummary = Pick<Incident, 'id' | 'title'>; // just these two
type FrozenIncident = Readonly<Incident>; // no field can be reassigned
type CountBySeverity = Record<Incident['severity'], number>; // { critical: number; major: number; minor: number }

function createIncident(title: string): Incident {
  return { id: 'INC-1', service: 'checkout-api', title, severity: 'minor' };
}
type Created = ReturnType<typeof createIncident>; // Incident
type CreateArgs = Parameters<typeof createIncident>; // [title: string]
```

| Utility                           | Gives you                                  |
| --------------------------------- | ------------------------------------------ |
| `Partial<T>` / `Required<T>`      | All fields optional / all required         |
| `Readonly<T>`                     | All fields read-only                       |
| `Pick<T, K>` / `Omit<T, K>`       | Keep / drop some fields                    |
| `Record<K, V>`                    | An object with keys `K` and values `V`     |
| `ReturnType<F>` / `Parameters<F>` | A function's return type / parameter tuple |
| `Awaited<T>`                      | What a `Promise` resolves to               |
| `NonNullable<T>`                  | `T` without `null` and `undefined`         |

### Mapped types

Build a new type by looping over the keys of another. This is how `Partial` itself is written.

```ts
type Flags<T> = { [K in keyof T]: boolean };

type Checks = { latency: number; errors: number };
type CheckFlags = Flags<Checks>; // { latency: boolean; errors: boolean }
```

### Conditional types and `infer`

`A extends B ? X : Y` is an if/else for types. `infer` captures a part of a type.

```ts
type IsString<T> = T extends string ? 'yes' : 'no';
type A = IsString<'db-1'>; // 'yes'

type ElementOf<T> = T extends readonly (infer U)[] ? U : never;
type Sample = ElementOf<number[]>; // number
```

### Template literal types

Build string types from other string types.

```ts
type Env = 'dev' | 'prod';
type ServiceName = 'checkout' | 'payments';

type Host = `${ServiceName}.${Env}.internal`; // 'checkout.dev.internal' | 'checkout.prod.internal' | …
type EventName = `incident:${'opened' | 'resolved'}`; // 'incident:opened' | 'incident:resolved'
```

---

## 11. Classes

_Session 09_

### Fields, constructors and access modifiers

| Modifier           | Who can use it                                         |
| ------------------ | ------------------------------------------------------ |
| `public` (default) | Anyone                                                 |
| `protected`        | The class and its subclasses                           |
| `private`          | Only the class. A **compile-time** check only.         |
| `#field`           | Only the class. Enforced at **runtime** by JavaScript. |
| `readonly`         | Set once, in the declaration or the constructor        |

```ts
class HealthCheck {
  readonly service: string;
  private failures = 0;
  #token: string; // truly private at runtime

  constructor(service: string, token: string) {
    this.service = service;
    this.#token = token;
  }

  recordFailure(): number {
    this.failures += 1;
    return this.failures;
  }
}

const hc = new HealthCheck('payments-api', 'secret');
hc.recordFailure();
// hc.failures; // ❌ Property 'failures' is private and only accessible within class 'HealthCheck'.
```

> TypeScript's shorthand `constructor(private name: string)` (a "parameter property") is not used in this course, because Node can't run it without a build step.

### Abstract classes and inheritance

An `abstract` class can't be created directly. It shares code and leaves `abstract` methods for subclasses to fill in.

```ts
abstract class Probe {
  protected readonly target: string;

  constructor(target: string) {
    this.target = target;
  }

  abstract check(): boolean;

  report(): string {
    return `${this.target}: ${this.check() ? 'up' : 'down'}`;
  }
}

class PingProbe extends Probe {
  check(): boolean {
    return this.target.length > 0;
  }
}

new PingProbe('db-1').report(); // 'db-1: up'
```

### Interfaces, `implements` and dependency injection

`implements` promises a class matches an interface. Pass dependencies **in through the constructor** so tests can hand in a fake.

```ts
interface Notifier {
  send(message: string): void;
}

class SlackNotifier implements Notifier {
  send(message: string): void {
    console.log(`slack: ${message}`);
  }
}

class FakeNotifier implements Notifier {
  sent: string[] = [];
  send(message: string): void {
    this.sent.push(message);
  }
}

class IncidentService {
  private readonly notifier: Notifier;

  constructor(notifier: Notifier) {
    this.notifier = notifier; // depends on the interface, not on Slack
  }

  open(title: string): void {
    this.notifier.send(`opened: ${title}`);
  }
}

new IncidentService(new SlackNotifier()).open('disk full'); // production
const fake = new FakeNotifier();
new IncidentService(fake).open('disk full'); // test: check fake.sent
```

> Prefer **composition** (a class holds other objects, as `IncidentService` holds a `Notifier`) over long inheritance chains.

---

## 12. Async code and HTTP

_Session 10_

### `Promise<T>` and `async`/`await`

An `async` function always returns a `Promise`. `await` unwraps it.

```ts
async function getLatency(service: string): Promise<number> {
  return service.length * 10;
}

async function main(): Promise<void> {
  const ms = await getLatency('db-1'); // number
  const all = await Promise.all([getLatency('a'), getLatency('bb')]); // number[]
  console.log(ms, all);
}

type Latency = Awaited<ReturnType<typeof getLatency>>; // number
```

### Typed `fetch`

`response.json()` returns `Promise<any>`. Give the result a type at the boundary, and remember a type here is only a **claim** until you validate it (see section 13).

```ts
type ServiceStatus = { name: string; up: boolean };

async function fetchStatus(
  baseUrl: string,
  signal?: AbortSignal,
): Promise<ServiceStatus> {
  const response = await fetch(`${baseUrl}/status`, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as ServiceStatus; // a claim, not a check
}
```

### Typed error results and cancellation

Return a `Result` instead of throwing, so callers **must** handle failure. Cancel slow requests with `AbortSignal.timeout`.

```ts
type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };

async function tryFetch(url: string): Promise<Result<string>> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return { ok: true, value: await response.text() };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
}
```

---

## 13. Runtime validation

_Session 11_

**Types disappear at runtime.** JSON from an API, a file or the command line can be anything, so check it where it enters the program (the **boundary**). After that, the types can be trusted.

### By hand: `unknown` and a type guard

```ts
type Alert = { service: string; severity: 'critical' | 'major' | 'minor' };

function isAlert(value: unknown): value is Alert {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.service === 'string' &&
    (v.severity === 'critical' ||
      v.severity === 'major' ||
      v.severity === 'minor')
  );
}

const data: unknown = JSON.parse('{"service":"db-1","severity":"major"}');
if (isAlert(data)) {
  console.log(data.severity); // safe
}
```

### With Zod: one schema, one type

Write a **schema**. It validates at runtime, and `z.infer` derives the TypeScript type from it, so the two can't drift apart.

```ts
import { z } from 'zod';

const AlertSchema = z.object({
  service: z.string().min(1),
  severity: z.enum(['critical', 'major', 'minor']),
  incidentId: z.string().optional(),
});

type Alert = z.infer<typeof AlertSchema>; // { service: string; severity: …; incidentId?: string }

const result = AlertSchema.safeParse(
  JSON.parse('{"service":"db-1","severity":"urgent"}'),
);
if (result.success) {
  const alert: Alert = result.data;
  console.log(alert.service);
} else {
  console.log(result.error.issues[0]?.message); // explains what's wrong
}
```

> `parse` throws on bad data and `safeParse` returns a result. Use `safeParse` when you want to turn errors into a message or a `Result`.

---

## 14. Putting it together

_Sessions 06 and 12_

The final workshop's `opsctl` CLI uses almost everything above:

```ts
// 1. Strings come in (argv), get validated, and become a discriminated union.
type Command =
  | { name: 'list'; service?: string }
  | { name: 'open'; service: string; title: string }
  | { name: 'resolve'; id: string };

// 2. An exhaustive switch dispatches each command, with a typed exit code.
type ExitCode = 0 | 1 | 2;

function run(command: Command): ExitCode {
  switch (command.name) {
    case 'list':
      console.log(`listing ${command.service ?? 'all services'}`);
      return 0;
    case 'open':
      console.log(`opening "${command.title}" on ${command.service}`);
      return 0;
    case 'resolve':
      console.log(`resolving ${command.id}`);
      return 0;
    default: {
      const unreachable: never = command;
      return unreachable;
    }
  }
}

run({ name: 'open', service: 'payments-api', title: 'p95 over SLO' });
```

The habits that tie the course together:

1. **Validate at the boundary** (CLI arguments, HTTP responses, files), then trust the types inside.
2. **Model states as discriminated unions**, not as a bag of optional fields.
3. **Derive types** from one source of truth (utility types, `z.infer`) instead of copying them.
4. **Depend on interfaces** and inject them, so code is easy to test.
5. **Prefer narrowing over `as`**, and `unknown` over `any`.

---

## 15. Concept to session map

| Session                     | Concepts                                                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 01 Setup                    | TypeScript as a checker, `tsc` vs `tsx`, editor support                                                                               |
| 02 Compiler basics          | `tsconfig.json`, inference, primitives, arrays, tuples, `any`/`unknown`/`void`/`never`, strict mode                                   |
| 03 Functions and contracts  | Typed functions, optional/default/rest parameters, function types, overloads, object types, `readonly`, `type` vs `interface`         |
| 04 Unions and narrowing     | Literal types, unions, intersections, `typeof`/`instanceof`/`in`, discriminated unions, `never`, type predicates, assertion functions |
| 05 Modules and interop      | ES modules, `import type`, `.d.ts` files, `declare module`, `declare global`, structural typing, readonly arrays                      |
| 06 Foundations workshop     | Reading errors, assertions vs narrowing, `satisfies`, results as types, code review                                                   |
| 07 Generics                 | Generic functions and types, constraints, `keyof`, `T[K]`, defaults, generic classes                                                  |
| 08 Type transforms          | Utility types, mapped types, conditional types, `infer`, template literal types                                                       |
| 09 Classes and architecture | Access modifiers, `#private`, `readonly`, abstract classes, `implements`, dependency injection, composition                           |
| 10 Async and HTTP           | `Promise<T>`, `async`/`await`, `Awaited`, typed `fetch`, `Result` types, `AbortSignal`                                                |
| 11 Runtime validation       | `unknown` at the boundary, hand-written guards, Zod schemas, `z.infer`, error propagation                                             |
| 12 Integration workshop     | Typed CLI options, command unions, exhaustive dispatch, module boundaries, debugging                                                  |
