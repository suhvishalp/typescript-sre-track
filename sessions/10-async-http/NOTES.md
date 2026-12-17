# Session 10 study notes · Async TypeScript and HTTP

[Session lab](README.md)

These notes follow the code-along in order. Each section has the idea, then the finished code from the walkthrough so you can catch up or revise. Outputs are from macOS; they're the same on Linux and Windows. Timings are rounded to the nearest 100 ms.

---

## 1. `Promise<T>` and `async`/`await` (code-along 1)

A `Promise<T>` is a value that **will** hold a `T` later (or a failure). Its type says what it resolves to.

| You write                                       | TypeScript sees                                                           |
| ----------------------------------------------- | ------------------------------------------------------------------------- |
| `async function isHealthy(…): Promise<boolean>` | Calling it gives a `Promise<boolean>`, **always**, even for `return true` |
| `const check = await probe(service)`            | `await` unwraps: `Promise<HealthCheck>` → `HealthCheck`                   |
| `throw new Error(…)` inside an `async` function | The promise **rejects**; it doesn't throw at the call site                |
| `try { await p } catch (error) { … }`           | `await` turns the rejection back into a throw; `error` is `unknown`       |

**Annotate the return type of exported async functions** as `Promise<T>`. It documents the contract and the compiler checks every `return` against `T`. The declared return type of an `async` function must be a `Promise`:

```
TS1064: The return type of an async function or method must be the global Promise<T> type. Did you mean to write 'Promise<boolean>'?
```

Two errors you'll meet when you forget `await`:

```
TS2322: Type 'Promise<boolean>' is not assignable to type 'boolean'.
TS2801: This condition will always return true since this 'Promise<boolean>' is always defined.
        Did you forget to use 'await'?
```

The second one matters in on-call scripts: `if (isHealthy(…))` without `await` is always true, because a Promise object is truthy.

### `Awaited<T>`

`Awaited<T>` is the type `await` gives you. It unwraps nested promises all the way, and pairs with `ReturnType` (Session 08) to name "what this async function produces":

```ts
type ProbeResult = Awaited<ReturnType<typeof probe>>; // HealthCheck
type Unwrapped = Awaited<Promise<Promise<number>>>; // number
```

### `Promise.all` and `Promise.allSettled`

| Call                                     | Result type                           | When one input rejects                         |
| ---------------------------------------- | ------------------------------------- | ---------------------------------------------- |
| `await Promise.all([probe(…), count()])` | A **tuple**: `[HealthCheck, number]`  | The whole thing rejects with that first reason |
| `await Promise.all(names.map(probe))`    | An array: `HealthCheck[]`             | Same                                           |
| `await Promise.allSettled([...])`        | `PromiseSettledResult<HealthCheck>[]` | Never rejects; each entry says what happened   |

Each `PromiseSettledResult<T>` is a union: `{ status: 'fulfilled'; value: T }` or `{ status: 'rejected'; reason: any }`. Narrow on `status` before you touch `value`; otherwise:

```
TS2339: Property 'value' does not exist on type 'PromiseSettledResult<HealthCheck>'.
  Property 'value' does not exist on type 'PromiseRejectedResult'.
```

`reason` is typed `any` (anything can be thrown). Copy it into an `unknown` variable and narrow it.

Sequential `await`s add up; `Promise.all` waits for the slowest. Three 100 ms probes take about 300 ms one by one and about 100 ms together.

### Walkthrough step 1 code

```ts
import { countOpenIncidents, elapsed, probe } from './helpers/fakes.js';

async function isHealthy(service: string): Promise<boolean> {
  const check = await probe(service); // await unwraps Promise<HealthCheck> to HealthCheck
  return check.status < 500 && check.latencyMs <= 300;
}

const pending = isHealthy('checkout-api'); // hover: Promise<boolean>
console.log('1.1', pending instanceof Promise, await pending);

type ProbeResult = Awaited<ReturnType<typeof probe>>; // hover: HealthCheck
type Unwrapped = Awaited<Promise<Promise<number>>>; // hover: number
const sample: ProbeResult = await probe('inventory-api');
const count: Unwrapped = await countOpenIncidents();
console.log('1.2', sample.service, sample.latencyMs, 'ms ·', count, 'open');

const sequentialStart = performance.now();
const first = await probe('checkout-api');
const second = await probe('inventory-api');
const third = await probe('payments-api');
console.log(
  '1.3 one by one ',
  elapsed(sequentialStart),
  first.status,
  second.status,
  third.status,
);

const parallelStart = performance.now();
const [check, openCount] = await Promise.all([
  probe('checkout-api'),
  countOpenIncidents(),
]); // hover: const check: HealthCheck, const openCount: number
console.log(
  '1.3 Promise.all',
  elapsed(parallelStart),
  check.service,
  openCount,
);

const services = ['checkout-api', 'inventory-api', 'payments-api'];
const checks = await Promise.all(services.map(probe)); // hover: HealthCheck[]
console.log('1.3', checks.map((c) => `${c.service}=${c.status}`).join(' '));

const settled = await Promise.allSettled([
  probe('checkout-api'),
  probe('search-api'),
]); // hover: PromiseSettledResult<HealthCheck>[]
for (const result of settled) {
  if (result.status === 'fulfilled') {
    console.log('1.4 fulfilled', result.value.service, result.value.status);
  } else {
    const reason: unknown = result.reason; // typed `any`: treat it as unknown
    console.log(
      '1.4 rejected ',
      reason instanceof Error ? reason.message : reason,
    );
  }
}
```

Output:

```
1.1 true true
1.2 inventory-api 412 ms · 1 open
1.3 one by one  ~300 ms 200 200 503
1.3 Promise.all ~100 ms checkout-api 1
1.3 checkout-api=200 inventory-api=200 payments-api=503
1.4 fulfilled checkout-api 200
1.4 rejected  no route to search-api
```

## 2. Typed `fetch` (code-along 2)

An HTTP call fails in layers. Each layer needs its own check, and only the first one is a rejection:

| Layer       | How it fails                                | What `fetch` does                         | Your check                                  |
| ----------- | ------------------------------------------- | ----------------------------------------- | ------------------------------------------- |
| Transport   | DNS, connection refused, TLS, reset         | **Rejects** (`TypeError: fetch failed`)   | `try`/`catch` around `fetch`                |
| HTTP status | 404, 429, 500, 503 …                        | **Resolves**, `response.ok === false`     | `if (!response.ok)`                         |
| Body syntax | HTML error page, empty body, truncated JSON | `response.json()` rejects (`SyntaxError`) | `try`/`catch` around `.json()`              |
| Body shape  | Valid JSON, wrong fields                    | Nothing: `json()` gives you `any`         | A decoder: `(value: unknown) => value is T` |

### Request models

A **request model** is a type for what you send: query parameters or a JSON body. It turns API documentation into compiler checks:

```ts
export interface IncidentQuery {
  service?: ServiceName;
  status?: IncidentStatus;
  limit?: number;
}
```

```
incidentsUrl({ state: 'open' })    → TS2353: Object literal may only specify known properties, and 'state' does not exist in type 'IncidentQuery'.
incidentsUrl({ status: 'closed' }) → TS2322: Type '"closed"' is not assignable to type 'IncidentStatus | undefined'.
```

Types can't express every rule: `limit` is a `number`, but the server only accepts 1–50. Rules about values are checked at runtime (Session 11).

### `response.json()` is `Promise<any>`

`any` switches the checker off. `loose.itms` (a typo) compiles and prints `undefined`. Read the body into a variable typed **`unknown`** instead. With `unknown`, every property access is an error until you narrow:

```
TS18046: 'body' is of type 'unknown'.
```

### Response contracts

A **response contract** is the type of what you expect back (`IncidentList`), plus a check that narrows `unknown` to it. The check in the walkthrough is minimal on purpose (it doesn't look inside each incident); Session 11 validates every field with Zod.

### Walkthrough step 2 code

```ts
import type {
  IncidentList,
  IncidentStatus,
  ServiceName,
} from '../src/models.js';
import { mockFetch } from './helpers/fakes.js';

const baseUrl = 'http://status.local';

export interface IncidentQuery {
  service?: ServiceName;
  status?: IncidentStatus;
  limit?: number;
}

function incidentsUrl(query: IncidentQuery): URL {
  const url = new URL('/incidents', baseUrl);
  const params = url.searchParams;
  if (query.service !== undefined) params.set('service', query.service);
  if (query.status !== undefined) params.set('status', query.status);
  if (query.limit !== undefined) params.set('limit', String(query.limit));
  return url;
}
console.log('2.1', incidentsUrl({ status: 'open', limit: 2 }).href);

const down = await mockFetch(`${baseUrl}/services/payments-api/status`);
console.log('2.2', down.status, down.ok); // hover `down`: Response

const loose = await (await mockFetch(incidentsUrl({}))).json(); // hover: any
console.log('2.3 any lets a typo through:', loose.itms); // compiles, prints undefined

const body: unknown = await (await mockFetch(incidentsUrl({}))).json();
console.log('2.3 unknown makes you check first:', typeof body);

export function isIncidentList(value: unknown): value is IncidentList {
  return (
    typeof value === 'object' &&
    value !== null &&
    'items' in value &&
    Array.isArray(value.items) &&
    'total' in value &&
    typeof value.total === 'number'
  );
}

async function listIncidents(query: IncidentQuery): Promise<IncidentList> {
  const response = await mockFetch(incidentsUrl(query));
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const json: unknown = await response.json();
  if (!isIncidentList(json)) throw new Error('unexpected response body');
  return json; // narrowed: IncidentList
}

const open = await listIncidents({ status: 'open' });
console.log(
  '2.4',
  open.total,
  open.items.map((incident) => `${incident.id} ${incident.service}`),
);
```

Output:

```
2.1 http://status.local/incidents?status=open&limit=2
2.2 503 false
2.3 any lets a typo through: undefined
2.3 unknown makes you check first: object
2.4 1 [ 'INC-1005 payments-api' ]
```

## 3. Typed error results (code-along 3)

`Promise<ServiceStatus>` promises a status and says nothing about failure. When it throws, the caller's `catch (error)` gets `unknown` and can only tell failures apart by parsing message strings:

```
3.1 healthy  ok
3.1 offline  threw TypeError: fetch failed
3.1 gateway  threw Error: HTTP 502
3.1 maint    threw SyntaxError: Unexpected token '<', "<html>Down"... is not valid JSON
```

Put the failures **in the type** instead: a discriminated union on `kind`, inside the `Result<T, E>` from Session 07.

```ts
type FetchFailure =
  | { kind: 'network'; message: string }
  | { kind: 'http'; status: number }
  | { kind: 'parse'; message: string };

type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };
```

Now the signature `Promise<Result<ServiceStatus, FetchFailure>>` tells every caller what can go wrong, and the compiler makes them check:

- `result.value` before checking `result.ok` → `TS2339: Property 'value' does not exist on type 'Result<ServiceStatus, FetchFailure>'.`
- Inside `if (!result.ok)`, `switch (result.error.kind)` narrows to one member: `status` exists only in the `'http'` case.
- A `default` branch that assigns to `never` makes a new kind a compile error everywhere it isn't handled: `TS2322: Type '{ kind: "timeout"; ms: number; }' is not assignable to type 'never'.`

| Throw when …                                                       | Return a failure when …                                          |
| ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| It's a bug (impossible state, programming error)                   | It's an expected outcome of talking to the outside world         |
| No caller can do anything sensible with it                         | Callers decide differently per kind (retry? page someone? skip?) |
| You're at the very top (CLI `main`) and want to crash with a trace | You want the compiler to make every caller handle it             |

A function that returns `Result` should **never reject**, so `Promise.all` over such calls is safe: one failed service doesn't hide the others.

### Walkthrough step 3 code (from step 3.2)

```ts
type FetchFailure =
  | { kind: 'network'; message: string }
  | { kind: 'http'; status: number }
  | { kind: 'parse'; message: string };

type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };

async function getStatus(
  fetcher: typeof fetch,
  name: ServiceName,
): Promise<Result<ServiceStatus, FetchFailure>> {
  let response: Response;
  try {
    response = await fetcher(`${baseUrl}/services/${name}/status`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: { kind: 'network', message } };
  }
  if (!response.ok) {
    return { ok: false, error: { kind: 'http', status: response.status } };
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, error: { kind: 'parse', message: 'not JSON' } };
  }
  if (!isServiceStatus(body)) {
    return { ok: false, error: { kind: 'parse', message: 'wrong shape' } };
  }
  return { ok: true, value: body };
}

function describe(failure: FetchFailure): string {
  switch (failure.kind) {
    case 'network':
      return `no response (${failure.message})`;
    case 'http':
      return `HTTP ${failure.status}`;
    case 'parse':
      return `bad body (${failure.message})`;
    default: {
      const unreachable: never = failure;
      return unreachable;
    }
  }
}

for (const [label, fetcher] of servers) {
  const result = await getStatus(fetcher, 'checkout-api');
  console.log(
    '3.3',
    label.padEnd(8),
    result.ok ? result.value.state : describe(result.error),
  );
}
```

Output:

```
3.3 healthy  ok
3.3 offline  no response (fetch failed)
3.3 gateway  HTTP 502
3.3 maint    bad body (not JSON)
```

## 4. Cancellation (code-along 4)

`fetch` has no per-call deadline unless you give it one (Node's built-in limits are measured in minutes), so a hung server hangs your script. Cancellation in TypeScript and Node goes through one standard type, **`AbortSignal`**:

| Tool                                 | What it gives you                                             | When it aborts, `fetch` rejects with … |
| ------------------------------------ | ------------------------------------------------------------- | -------------------------------------- |
| `AbortSignal.timeout(ms)`            | A signal that aborts by itself after `ms`                     | a `DOMException` named `TimeoutError`  |
| `new AbortController()` + `.abort()` | A signal **you** abort (Ctrl+C, user gave up, sibling failed) | a `DOMException` named `AbortError`    |
| `AbortSignal.any([a, b])`            | A signal that aborts when **either** aborts                   | the reason of whichever fired first    |
| `AbortSignal.abort()`                | A signal that is already aborted                              | `AbortError`, at once                  |

The thrown value is `unknown` in a `catch`. `DOMException` is a subclass of `Error`, so narrow with `error instanceof Error`, then read `error.name`. The **name** is the only thing that tells a timeout from a cancel.

**Thread the signal through every layer.** Each function that does I/O takes an optional `{ signal?: AbortSignal }` and passes it on. A layer that drops it silently breaks cancellation: TypeScript can't see that (the parameter is optional), though ESLint flags the unused `options`. If a layer must always be cancellable, make `signal` **required** and the compiler enforces it.

### Walkthrough step 4 code

```ts
// 4.1 a deadline
try {
  await mockFetch(slowUrl, { signal: AbortSignal.timeout(200) });
} catch (error) {
  console.log('4.1 deadline:', nameOf(error));
}

// 4.2 the caller cancels
const controller = new AbortController();
setTimeout(() => controller.abort(), 50);
try {
  await mockFetch(slowUrl, { signal: controller.signal });
} catch (error) {
  console.log('4.2 cancelled:', nameOf(error));
}

// 4.3 both, as data
function toFailure(error: unknown, timeoutMs: number): FetchFailure {
  const name = nameOf(error);
  if (name === 'TimeoutError') return { kind: 'timeout', ms: timeoutMs };
  if (name === 'AbortError') return { kind: 'aborted' };
  return { kind: 'network', message: String(error) };
}

export async function getStatus(
  name: ServiceName,
  options: CallOptions = {},
): Promise<Result<ServiceStatus, FetchFailure>> {
  const timeoutMs = 300;
  const deadline = AbortSignal.timeout(timeoutMs);
  const signal =
    options.signal === undefined
      ? deadline
      : AbortSignal.any([options.signal, deadline]); // aborts when EITHER aborts
  try {
    const response = await mockFetch(`${baseUrl}/services/${name}/status`, {
      signal,
    });
    if (!response.ok) {
      return { ok: false, error: { kind: 'http', status: response.status } };
    }
    const body: unknown = await response.json();
    return isServiceStatus(body)
      ? { ok: true, value: body }
      : { ok: false, error: { kind: 'parse', message: 'wrong shape' } };
  } catch (error) {
    return { ok: false, error: toFailure(error, timeoutMs) };
  }
}

// 4.4 thread the signal: sweep → getStatus → fetch
const fleet: readonly ServiceName[] = [
  'checkout-api',
  'inventory-api',
  'payments-api',
];

async function sweep(options: CallOptions = {}): Promise<string[]> {
  const results = await Promise.all(
    fleet.map((name) => getStatus(name, options)), // pass it on, don't drop it
  );
  return results.map((result) =>
    result.ok ? result.value.state : result.error.kind,
  );
}

console.log('4.4 no cancel:   ', await sweep());

const operator = new AbortController();
setTimeout(() => operator.abort(), 100); // someone presses Ctrl+C after 100 ms
console.log('4.4 cancel early:', await sweep({ signal: operator.signal }));
```

Output (inventory-api answers after 800 ms in `mockFetch`):

```
4.1 deadline: TimeoutError
4.2 cancelled: AbortError
4.4 no cancel:    [ 'ok', 'timeout', 'http' ]
4.4 cancel early: [ 'ok', 'aborted', 'http' ]
```

If `sweep` calls `getStatus(name)` without passing `options`, "cancel early" prints `[ 'ok', 'timeout', 'http' ]`: the cancel never reached `fetch`.

## 5. The lab's client in one picture

```
caller ──(typed request model, optional signal)──▶ StatusClient method
                                                     │ builds the URL / JSON body
                                                     ▼
                                                   send<T>(method, path, decode, { body, signal })
                                                     │ signal = any([caller's signal, timeout(timeoutMs)])
                                                     │ fetch rejects?        → toFailure: timeout | aborted | network
                                                     │ !response.ok?         → { kind: 'http', status }
                                                     │ json() rejects?       → { kind: 'parse' }
                                                     │ !decode(json)?        → { kind: 'parse' }
                                                     ▼
caller ◀──────── Promise<Result<T, ApiFailure>> (never rejects) ─────────────
```

| `ApiFailure` kind | Cause                                   | Typical on-call reaction                         |
| ----------------- | --------------------------------------- | ------------------------------------------------ |
| `network`         | No response: DNS, refused, reset        | Retry with backoff; check the host/VPN           |
| `timeout`         | Our deadline fired                      | Retry once; the service may be overloaded        |
| `aborted`         | The caller cancelled                    | Do nothing: someone asked us to stop             |
| `http`            | A response with a non-2xx status        | 5xx: retry or page; 4xx: our request is wrong    |
| `parse`           | 2xx, but not the body the contract says | Don't retry; the API changed or a proxy answered |

`fetch` is injected through the constructor as `typeof fetch` (dependency injection from Session 09), so tests pass a fake and never open a port.

---

## Recall questions

1. What is the return type of `async function f() { return 42; }`?
2. What does `Awaited<Promise<Promise<string>>>` evaluate to?
3. `const [a, b] = await Promise.all([probe('x'), countOpenIncidents()])`. What are the types of `a` and `b`?
4. Why must you narrow on `status` before reading `value` from a `Promise.allSettled` entry?
5. A service answers `503` with a JSON body. Does `fetch` reject?
6. What type does `response.json()` return, and why is that dangerous?
7. Why read a response body into a variable typed `unknown` rather than casting it with `as T`?
8. Name the four ways an HTTP call can fail, layer by layer.
9. What does a `default` branch with `const unreachable: never = failure` buy you?
10. How do you tell a timeout from a caller's cancel when `fetch` rejects?
11. What does `AbortSignal.any([a, b])` do?
12. Why is `Promise.all` safe over functions that return `Promise<Result<…>>`?

<details><summary>Answers</summary>

1. `Promise<number>`. An `async` function always returns a Promise.
2. `string`. `Awaited` unwraps nested promises all the way, like `await` does.
3. `a: HealthCheck`, `b: number`. `Promise.all` over an array literal keeps a tuple type, one position per input.
4. Each entry is a union of `PromiseFulfilledResult<T>` (has `value`) and `PromiseRejectedResult` (has `reason`). `value` only exists after you narrow on `status === 'fulfilled'`.
5. No. `fetch` resolves for every HTTP status; `response.ok` is `false`. It only rejects when no response arrives.
6. `Promise<any>`. `any` switches off checking: typos and wrong shapes compile and fail (or lie) at runtime.
7. `as T` is a promise to the compiler that nobody checks. `unknown` forces you to narrow (a decoder or, in Session 11, a schema) before using the value.
8. Transport (fetch rejects), HTTP status (`!response.ok`), body syntax (`json()` rejects), body shape (the decoder says no).
9. Exhaustiveness: if someone adds a new kind to the union, every switch that doesn't handle it becomes a compile error.
10. By `error.name`: `TimeoutError` for `AbortSignal.timeout`, `AbortError` for `controller.abort()`. Narrow `error` (it's `unknown`) with `instanceof Error` first.
11. It returns a signal that aborts as soon as either `a` or `b` aborts, with that signal's reason.
12. They never reject: every failure is a value. So one failed call can't make `Promise.all` throw away the results of the others.

</details>
