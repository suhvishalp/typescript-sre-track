# Module 02 study notes · TypeScript Fundamentals

[Module lab](README.md)

These notes follow the code-along in order. Each section has the idea, a table or example, and the full code from the walkthrough. Run any step with `npm run lab -- 02 walk <n>` and check it with `npm run typecheck`.

---

## 0. Three tools, and the strict config

```
            ┌──── tsc (npm run typecheck) ──► errors such as TS2322, or silence
 .ts source ┼──── tsx (npm run lab …)      ──► types stripped, NOT checked ──► output
            └──── tsc build (Module 08)    ──► dist/*.js ──► node ──► output
```

| Tool  | What it does                                                   |
| ----- | -------------------------------------------------------------- |
| `tsc` | The TypeScript compiler. Here it only checks (`noEmit: true`). |
| `tsx` | Strips the types and runs a `.ts` file. **Does not check.**    |
| Node  | Runs JavaScript. All type annotations are gone at runtime.     |

TypeScript adds **no runtime checks**. Inside your program, types prove the pieces fit. At the boundary (JSON, env vars, HTTP), you must check data yourself.

The root `tsconfig.json`:

| Option                                  | Effect                                                                  |
| --------------------------------------- | ----------------------------------------------------------------------- |
| `strict: true`                          | A bundle of checks; the big one: `null` and `undefined` must be handled |
| `noUncheckedIndexedAccess: true`        | `arr[0]` has type `T \| undefined`, because the index might be missing  |
| `noEmit: true`                          | Check only; write no files                                              |
| `module` / `moduleResolution: NodeNext` | Model how Node loads ES modules (relative imports end in `.js`)         |
| `verbatimModuleSyntax: true`            | Type-only imports say `type`: `import { type LogEntry } from './x.js'`  |

---

## 1. Annotations, inference and config shapes

**Annotate the edges, infer the inside.** Parameters and return types are a function's contract with its callers: annotate them. Let the checker infer local variables.

| You write                    | Inferred type           | Why                                             |
| ---------------------------- | ----------------------- | ----------------------------------------------- |
| `const port = 4020`          | `4020`                  | a `const` primitive never changes: literal type |
| `let retries = 3`            | `number`                | a `let` may be reassigned: it widens            |
| `function f(ms = 5000)`      | `ms: number`            | the default value sets the type                 |
| `const t = { timeoutMs: 1 }` | `{ timeoutMs: number }` | object properties are writable, so they widen   |

An **interface** names the shape of an object. `name?: T` makes a property optional (it may be missing). `readonly` forbids writes through that reference; it is shallow. A **type alias** (`type Millis = number`) gives any type a name; it documents intent but does not create a new type.

### Walkthrough step 1 code

```ts
// STEP 1.1 — Let inference work inside; annotate the edges (parameters, returns).
const port = 4020; // hover: const port: 4020
let retries = 3; // hover: let retries: number
retries += 1;
function timeoutFor(service: string, fallbackMs = 5000): number {
  return service === 'payments-api' ? 2000 : fallbackMs;
}
console.log('1.1', port, retries, timeoutFor('payments-api'), timeoutFor('x'));

// TRY 1.1 — TS2345: Argument of type 'number' is not assignable to parameter of type 'string'.
// timeoutFor(4020);

// STEP 1.2 — An interface names the shape of a config object.
interface Target {
  name: string;
  url: string;
  intervalSeconds: number;
  timeoutMs: number;
  tags?: string[];
}
const checkout: Target = {
  name: 'checkout-api',
  url: 'http://localhost:4020/services/checkout-api/health',
  intervalSeconds: 30,
  timeoutMs: 2000,
};
console.log('1.2', checkout.name, checkout.timeoutMs);

// TRY 1.2 — TS2561: 'timeoutMS' does not exist in type 'Target'. Did you mean 'timeoutMs'?
// const typo: Target = { name: 'x', url: 'http://x', intervalSeconds: 30, timeoutMS: 2000 };

// STEP 1.3 — Optional properties may be undefined; handle that.
console.log('1.3', checkout.tags?.join(',') ?? 'no tags');
type Millis = number;
const budget: Millis = checkout.intervalSeconds * 1000 - checkout.timeoutMs;
console.log('1.3 budget ms', budget);

// TRY 1.3 — TS18048: 'checkout.tags' is possibly 'undefined'.
// console.log(checkout.tags.join(','));

// STEP 1.4 — readonly: config that nobody should change at runtime.
interface SloPolicy {
  readonly availability: number;
  readonly p95LatencyMs: number;
}
const slo: SloPolicy = { availability: 0.999, p95LatencyMs: 300 };
const services: readonly string[] = [
  'checkout-api',
  'inventory-api',
  'payments-api',
];
console.log('1.4', slo.availability, services.length);

// TRY 1.4 — TS2540 (read-only property) and TS2339 (no push on a readonly array).
// slo.availability = 0.99;
// services.push('search-api');
```

Output:

```
1.1 4020 4 2000 5000
1.2 checkout-api 2000
1.3 no tags
1.3 budget ms 28000
1.4 0.999 3
```

TRY diagnostics (from `npm run typecheck`):

```
error TS2345: Argument of type 'number' is not assignable to parameter of type 'string'.
error TS2561: Object literal may only specify known properties, but 'timeoutMS' does not exist in type 'Target'. Did you mean to write 'timeoutMs'?
error TS18048: 'checkout.tags' is possibly 'undefined'.
error TS2540: Cannot assign to 'availability' because it is a read-only property.
error TS2339: Property 'push' does not exist on type 'readonly string[]'.
```

> **In production:** in YAML or JSON, `timeoutMS: 2000` is silently ignored and the default applies. In a typed config object it doesn't compile.

---

## 2. Literal unions, discriminated unions, narrowing and `never`

| Concept             | Example                                           | What the checker does                           |
| ------------------- | ------------------------------------------------- | ----------------------------------------------- |
| Literal union       | `type Health = 'healthy' \| 'degraded' \| 'down'` | only these strings are allowed                  |
| Discriminated union | `{ kind: 'http'; … } \| { kind: 'tcp'; … }`       | picks the shape from the `kind` value           |
| Narrowing           | `if (probe.kind === 'http') { probe.status }`     | inside the branch, `probe` is the http shape    |
| Exhaustiveness      | `default: return assertNever(x)`                  | if a case is missing, `x` is not `never`: error |

Narrowing works with `===`, `typeof`, `in`, `instanceof`, truthiness and type guards (section 3).

Nagios-style exit codes (0 OK, 1 WARNING, 2 CRITICAL) are the contract many monitoring systems use for plugins.

### Walkthrough step 2 code

```ts
// STEP 2.1 — A literal union lists every allowed value.
type Health = 'healthy' | 'degraded' | 'down';
let state: Health = 'healthy';
state = 'degraded';
console.log('2.1', state);

// TRY 2.1 — TS2322: Type '"ok"' is not assignable to type 'Health'.
// state = 'ok';

// STEP 2.2 — A discriminated union: one shared `kind` field tells the shapes apart.
type ProbeResult =
  | { kind: 'http'; status: number; latencyMs: number }
  | { kind: 'tcp'; connected: boolean }
  | { kind: 'dns'; addresses: string[] };

const probes: ProbeResult[] = [
  { kind: 'http', status: 503, latencyMs: 41 },
  { kind: 'tcp', connected: true },
  { kind: 'dns', addresses: [] },
];
console.log('2.2', probes.length);

// TRY 2.2 — TS2353: 'status' does not exist in type '{ kind: "tcp"; connected: boolean; }'.
// const wrong: ProbeResult = { kind: 'tcp', status: 200 };

// STEP 2.3 — Narrowing: after checking `kind`, the checker knows the shape.
function isHealthy(probe: ProbeResult): boolean {
  if (probe.kind === 'http') return probe.status < 500;
  if (probe.kind === 'tcp') return probe.connected;
  return probe.addresses.length > 0; // only 'dns' is left
}
console.log('2.3', probes.map(isHealthy));

// STEP 2.4 — `never` makes a forgotten case a compile error.
function assertNever(value: never): never {
  throw new Error(`unhandled case: ${JSON.stringify(value)}`);
}

function exitCodeFor(health: Health): 0 | 1 | 2 {
  switch (health) {
    case 'healthy':
      return 0; // Nagios-style: OK
    case 'degraded':
      return 1; // WARNING
    case 'down':
      return 2; // CRITICAL
    default:
      return assertNever(health);
  }
}
console.log('2.4', exitCodeFor('healthy'), exitCodeFor('down'));

// TRY 2.4 — add | 'maintenance' to Health in STEP 2.1, then run typecheck:
//   TS2345: Argument of type '"maintenance"' is not assignable to parameter of type 'never'.
```

Output:

```
2.1 degraded
2.2 3
2.3 [ false, true, false ]
2.4 0 2
```

TRY diagnostics:

```
error TS2322: Type '"ok"' is not assignable to type 'Health'.
error TS2353: Object literal may only specify known properties, and 'status' does not exist in type '{ kind: "tcp"; connected: boolean; }'.
error TS2345: Argument of type '"maintenance"' is not assignable to parameter of type 'never'.
```

> **In production:** someone adds a new state next quarter. With `assertNever`, the build fails in every `switch` that doesn't handle it. Without it, a monitoring plugin quietly returns `undefined` and exits with the wrong code.

---

## 3. `unknown` at the boundary, and type guards

| Type      | Meaning                                      | Use it for                                   |
| --------- | -------------------------------------------- | -------------------------------------------- |
| `any`     | "Don't check this." Every operation allowed. | almost never (`JSON.parse` returns it)       |
| `unknown` | "Prove what this is before you use it."      | JSON, env vars, HTTP bodies, `catch (error)` |

A **type guard** is a function whose return type is a type predicate, `value is T`. Its body is a normal runtime check. When it returns `true`, the checker treats the value as `T`.

An **assertion** (`value as T`) is different: it changes what the checker believes without checking anything. Never use one at a boundary.

### Walkthrough step 3 code

```ts
// Given: health endpoint bodies, exactly as text arrives from the network.
const rawBodies = [
  '{"status":"ok","version":"1.4.2","checks":{"db":"ok","cache":"ok"}}',
  '{"status":"degraded","version":"1.4.2","checks":{"db":"ok","cache":"down"}}',
  '{"status":"ok"}',
  '<html>502 Bad Gateway</html>',
];

// STEP 3.1 — JSON.parse returns `any`. Store it as `unknown` instead.
const loose = JSON.parse(rawBodies[0] ?? '');
console.log('3.1 typo compiles:', loose.stauts);
const body: unknown = JSON.parse(rawBodies[0] ?? '');
console.log('3.1', typeof body);

// TRY 3.1 — TS18046: 'body' is of type 'unknown'.
// console.log(body.status);

// STEP 3.2 — Type guards turn a runtime check into a type.
type HealthStatus = 'ok' | 'degraded' | 'down';
interface HealthBody {
  status: HealthStatus;
  version: string;
  checks: Record<string, string>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isHealthBody(value: unknown): value is HealthBody {
  if (!isRecord(value)) return false;
  const { status, version, checks } = value;
  return (
    (status === 'ok' || status === 'degraded' || status === 'down') &&
    typeof version === 'string' &&
    isRecord(checks) &&
    Object.values(checks).every((check) => typeof check === 'string')
  );
}
console.log('3.2', isHealthBody(body), isHealthBody({ status: 'ok' }));

// STEP 3.3 — One safe entry point: text in, a trusted value or a reason out.
function parseHealth(text: string): HealthBody | string {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    return `invalid JSON (${error instanceof Error ? error.name : 'unknown'})`;
  }
  return isHealthBody(data) ? data : 'unexpected shape';
}

for (const text of rawBodies) {
  const result = parseHealth(text);
  if (typeof result === 'string') console.log('3.3 rejected:', result);
  else console.log('3.3', result.status, result.version, result.checks);
}
```

Output:

```
given: 4 bodies
3.1 typo compiles: undefined
3.1 object
3.2 true false
3.3 ok 1.4.2 { db: 'ok', cache: 'ok' }
3.3 degraded 1.4.2 { db: 'ok', cache: 'down' }
3.3 rejected: unexpected shape
3.3 rejected: invalid JSON (SyntaxError)
```

TRY diagnostic:

```
error TS18046: 'body' is of type 'unknown'.
```

> **In production:** a proxy in front of a service returns an HTML error page with status 502. A health checker that does `JSON.parse(body) as HealthBody` crashes or reports `status: undefined`. One that uses a guard reports "invalid JSON" and moves on.

---

## 4. Generics and utility types

A **generic** has a type parameter (`<T>`): the caller's type flows through. `Result<T, E>` is a generic discriminated union for "success with a value, or failure with an error", like Go's `value, err` or Rust's `Result`.

| Utility type   | Result                              | Typical ops use                         |
| -------------- | ----------------------------------- | --------------------------------------- |
| `Partial<T>`   | every property optional             | per-target or per-environment overrides |
| `Pick<T, K>`   | only the properties named in `K`    | a narrower view for one function        |
| `Omit<T, K>`   | every property except those in `K`  | strip secrets before logging            |
| `Record<K, V>` | an object with exactly the keys `K` | one owner, threshold or URL per service |
| `Readonly<T>`  | every property `readonly`           | config objects                          |

### Walkthrough step 4 code

```ts
// STEP 4.1 — A generic function keeps the caller's type.
function firstOr<T>(items: readonly T[], fallback: T): T {
  return items[0] ?? fallback;
}
const firstPort = firstOr([4020, 4021], 80); // hover: number
const firstHost = firstOr([], 'localhost'); // hover: string
console.log('4.1', firstPort, firstHost);

// STEP 4.2 — Result<T, E>: success or failure, as a value.
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

function parsePort(raw: string): Result<number, string> {
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { ok: false, error: `invalid port: "${raw}"` };
  }
  return { ok: true, value: port };
}
for (const raw of ['4020', '', '70000']) {
  const result = parsePort(raw);
  console.log('4.2', result.ok ? result.value : result.error);
}

// TRY 4.2 — TS2339: Property 'value' does not exist on type 'Result<number, string>'.
// console.log(parsePort('4020').value);

// STEP 4.3 — Partial for overrides, Pick for a narrower view.
interface CheckSettings {
  intervalSeconds: number;
  timeoutMs: number;
  retries: number;
}
const defaults: CheckSettings = {
  intervalSeconds: 30,
  timeoutMs: 2000,
  retries: 2,
};

function withOverrides(
  base: CheckSettings,
  overrides: Partial<CheckSettings>,
): CheckSettings {
  return { ...base, ...overrides };
}
type TimingOnly = Pick<CheckSettings, 'intervalSeconds' | 'timeoutMs'>;
const payments = withOverrides(defaults, { timeoutMs: 1000 });
const timing: TimingOnly = { intervalSeconds: 10, timeoutMs: 500 };
console.log('4.3', payments, timing);

// STEP 4.4 — Record<Service, T>: one entry for every service, checked.
type Service = 'checkout-api' | 'inventory-api' | 'payments-api';
const onCall: Record<Service, string> = {
  'checkout-api': 'team-cart',
  'inventory-api': 'team-stock',
  'payments-api': 'team-money',
};
console.log('4.4', onCall['payments-api'], Object.keys(onCall).length);

// TRY 4.4 — TS2741: Property '"payments-api"' is missing ... but required in type 'Record<Service, string>'.
// const partialRota: Record<Service, string> = { 'checkout-api': 'a', 'inventory-api': 'b' };
```

Output:

```
4.1 4020 localhost
4.2 4020
4.2 invalid port: ""
4.2 invalid port: "70000"
4.3 { intervalSeconds: 30, timeoutMs: 1000, retries: 2 } { intervalSeconds: 10, timeoutMs: 500 }
4.4 team-money 3
```

TRY diagnostics:

```
error TS2339: Property 'value' does not exist on type 'Result<number, string>'.
  Property 'value' does not exist on type '{ ok: false; error: string; }'.
error TS2741: Property '"payments-api"' is missing in type '{ 'checkout-api': string; 'inventory-api': string; }' but required in type 'Record<Service, string>'.
```

> **In production:** type the on-call rota as `Record<Service, string>`. When a fourth service is added to `Service`, the build fails until someone owns it.

---

## 5. The lab pattern: collect every error

When validating a config that a person wrote, report **all** problems at once, so they can fix everything in one round:

1. Check the top level. If it isn't usable (not an object, no `targets` array), stop with one error.
2. For each item, check each field and push a message (with its path, like `targets[2].timeoutMs`) into an `errors` array.
3. Only compare two fields when both are already valid.
4. Return `{ ok: false, error: errors }` if there are any, otherwise the cleaned value.

---

## Reading a diagnostic

```
sessions/02-ts-fundamentals/walkthrough/02-unions-narrowing.ts(15,1): error TS2322: Type '"ok"' is not assignable to type 'Health'.
```

File, `(line,column)`, error code, message. Read the **first** error first.

| Code    | Means                                                  |
| ------- | ------------------------------------------------------ |
| TS2322  | Value type doesn't match the declared type             |
| TS2345  | Argument type doesn't match the parameter (or `never`) |
| TS2339  | Property doesn't exist on this type                    |
| TS2353  | Object literal has a property the type doesn't know    |
| TS2561  | Same, with a "did you mean" suggestion                 |
| TS2540  | Assigning to a readonly property                       |
| TS2741  | A required property is missing                         |
| TS2366  | A function can end without returning (missing case)    |
| TS18046 | Using a value of type `unknown` without narrowing      |
| TS18048 | Value is possibly `undefined`                          |

The line and column depend on your file; the code and message are what to look for.

---

## Common errors

| Symptom                                          | Cause                                          | Fix                                     |
| ------------------------------------------------ | ---------------------------------------------- | --------------------------------------- |
| Demo runs, `typecheck` fails                     | `tsx` doesn't check types                      | always run `npm run typecheck`          |
| `'x' is of type 'unknown'`                       | using outside data before narrowing            | write or reuse a type guard             |
| `Property 'value' does not exist on type Result` | reading the success field before checking `ok` | `if (result.ok) { result.value }`       |
| Errors vanish after adding `as MyType`           | an assertion silenced the checker              | replace it with a guard                 |
| `NaN` passes a number check                      | `typeof NaN === 'number'`                      | `Number.isInteger` or `Number.isFinite` |
| Only one validation error reported               | `return` on the first failure                  | push into an array and keep going       |

---

## Recall questions

1. Does a green `npm run lab -- 02 demo` prove the code typechecks?
2. What is the type of `const state = 'down'`? Of `let state = 'down'`?
3. What makes a union "discriminated", and what does the checker do with the discriminant?
4. Why does `assertNever(x)` in a `default` branch fail to compile when a case is missing?
5. `JSON.parse` returns `any`. Why store the result as `unknown`?
6. What is the difference between `isHealthBody(value)` returning `true` and writing `value as HealthBody`?
7. Which utility type would you use for per-environment overrides of a config? For "one URL per service, none missing"?

<details>
<summary>Answers</summary>

1. No. `tsx` strips types without checking. Run `npm run typecheck`.
2. The literal type `'down'` for the `const`; `string` for the `let`.
3. Every member has a shared property with a different literal value (like `kind`). Checking that property narrows the value to one member.
4. When every case is handled, the value in `default` has type `never`. If a case is missing, it still has that member's type, which is not assignable to `never`.
5. `any` lets typos and wrong types through to runtime. `unknown` forces you to check the value first.
6. The guard checks the value at runtime and only then narrows the type. The assertion checks nothing; it only changes what the checker believes.
7. `Partial<Config>` for overrides; `Record<Service, string>` for one URL per service.

</details>

## Further reading

- [TypeScript Handbook: Everyday Types](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html)
- [TypeScript Handbook: Narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html) (includes discriminated unions and `never` exhaustiveness)
- [TypeScript Handbook: Object Types](https://www.typescriptlang.org/docs/handbook/2/objects.html)
- [TypeScript Handbook: Generics](https://www.typescriptlang.org/docs/handbook/2/generics.html)
- [TypeScript: Utility Types](https://www.typescriptlang.org/docs/handbook/utility-types.html)
- [TSConfig reference](https://www.typescriptlang.org/tsconfig/)
