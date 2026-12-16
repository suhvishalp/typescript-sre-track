# Module 06 study notes · Reliability engineering

[Module lab](README.md)

These notes follow the code-along in order. Each section has the idea, an example, and the code from the walkthrough so you can catch up or revise.

**The one idea:** a retry is extra load on something that is already struggling. Retry only what can succeed, wait longer each time, spread out, and stop entirely when the dependency is down.

---

## 1. Classify failures, and put a timeout on everything

| Failure                                                | Retry?             | Why                                                          |
| ------------------------------------------------------ | ------------------ | ------------------------------------------------------------ |
| `500`, `502`, `503`, `504`                             | yes                | Often transient: a deploy, an overloaded instance            |
| `501 Not Implemented`                                  | no                 | The server will never support it                             |
| `408 Request Timeout`, `429 Too Many Requests`         | yes                | Slow down and try again; honour `Retry-After`                |
| `400`, `401`, `403`, `404`, `409`, `422`               | no                 | Your request is wrong; retrying sends the same wrong request |
| `ECONNRESET`, `ECONNREFUSED`, `ETIMEDOUT`, `EAI_AGAIN` | yes                | Transient network trouble                                    |
| `ENOTFOUND`                                            | no                 | DNS says the name doesn't exist: usually a config typo       |
| Timeout (`TimeoutError`)                               | yes, if idempotent | The request may have reached the server (section 3)          |
| Valid response, wrong shape                            | no                 | A contract problem, not a blip                               |

Put the rules in **one** function. A discriminated union of outcomes plus a `never` check means a new failure kind can't be forgotten.

**Timeouts on everything.** A call without a deadline can hang your script forever, like `curl` without `--max-time`.

| Tool                      | What it does                                                 |
| ------------------------- | ------------------------------------------------------------ |
| `AbortSignal.timeout(ms)` | A signal that aborts itself after `ms` with a `TimeoutError` |
| `fetch(url, { signal })`  | `fetch` rejects when the signal aborts                       |
| `AbortSignal.any([a, b])` | Aborts when any input aborts: a deadline **or** a shutdown   |

### Walkthrough step 1 code

```ts
/**
 * Module 06 · Code-along 1 — Classify failures, put a timeout on everything
 *
 * Run it:    npm run lab -- 06 walk 1
 * Check it:  npm run typecheck
 */

// STEP 1.1 — Model what can happen to a call as a discriminated union. (Given: read and hover.)
type Outcome =
  | { kind: 'http'; status: number }
  | { kind: 'network'; code: string }
  | { kind: 'timeout'; afterMs: number };
type Decision = 'retry' | 'fail';

const outcomes: Outcome[] = [
  { kind: 'http', status: 400 },
  { kind: 'http', status: 401 },
  { kind: 'http', status: 404 },
  { kind: 'http', status: 429 },
  { kind: 'http', status: 500 },
  { kind: 'http', status: 501 },
  { kind: 'http', status: 503 },
  { kind: 'network', code: 'ECONNRESET' },
  { kind: 'network', code: 'ENOTFOUND' },
  { kind: 'timeout', afterMs: 2_000 },
];

// STEP 1.2 — Decide once, in one place: is this failure worth another attempt?
const transientCodes = ['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'EAI_AGAIN'];

function classify(outcome: Outcome): Decision {
  switch (outcome.kind) {
    case 'http':
      if (outcome.status === 408 || outcome.status === 429) return 'retry';
      return outcome.status >= 500 && outcome.status !== 501 ? 'retry' : 'fail';
    case 'network':
      return transientCodes.includes(outcome.code) ? 'retry' : 'fail';
    case 'timeout':
      return 'retry';
    default: {
      const unreachable: never = outcome;
      return unreachable;
    }
  }
}

for (const outcome of outcomes) {
  const detail =
    outcome.kind === 'http'
      ? outcome.status
      : outcome.kind === 'network'
        ? outcome.code
        : `${outcome.afterMs}ms`;
  console.log(
    '1.2',
    outcome.kind.padEnd(8),
    String(detail).padEnd(11),
    classify(outcome),
  );
}

// TRY 1.2 — add `| { kind: 'tls'; reason: string }` to Outcome. Which line complains, and why?

// STEP 1.3 — Timeouts on everything. A slow dependency that honours an AbortSignal.
function slowDependency(ms: number, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(`answered after ${ms} ms`), ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

for (const ms of [20, 300]) {
  try {
    console.log('1.3', await slowDependency(ms, AbortSignal.timeout(100)));
  } catch (error) {
    const name = error instanceof Error ? error.name : 'unknown';
    console.log('1.3 gave up:', name, String(error));
  }
}

// STEP 1.4 — Combine signals: give up on timeout OR on shutdown, whichever comes first.
const shutdown = new AbortController();
const signal = AbortSignal.any([shutdown.signal, AbortSignal.timeout(1_000)]);
setTimeout(() => shutdown.abort(new Error('SIGTERM received')), 30);
try {
  await slowDependency(500, signal);
} catch (error) {
  console.log('1.4 gave up:', String(error));
}
```

Output:

```
1.2 http     400         fail
1.2 http     401         fail
1.2 http     404         fail
1.2 http     429         retry
1.2 http     500         retry
1.2 http     501         fail
1.2 http     503         retry
1.2 network  ECONNRESET  retry
1.2 network  ENOTFOUND   fail
1.2 timeout  2000ms      retry
1.3 answered after 20 ms
1.3 gave up: TimeoutError TimeoutError: The operation was aborted due to timeout
1.4 gave up: Error: SIGTERM received
```

TRY 1.2 (add `| { kind: 'tls'; reason: string }` to `Outcome`):

```
error TS2322: Type '{ kind: "tls"; reason: string; }' is not assignable to type 'never'.
error TS2339: Property 'afterMs' does not exist on type '{ kind: "timeout"; afterMs: number; } | { kind: "tls"; reason: string; }'.
```

---

## 2. Backoff, jitter, Retry-After and retry budgets

### The formula

```
ceiling(attempt) = min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1))
delay(attempt)   = floor(random() * ceiling(attempt))        ← "full jitter"
```

| Piece              | Problem it solves                                                     |
| ------------------ | --------------------------------------------------------------------- |
| Exponential growth | Gives a struggling service more room each time                        |
| Cap (`maxDelayMs`) | Stops attempt 12 from waiting minutes                                 |
| Full jitter        | Spreads clients out so they don't retry in lockstep (thundering herd) |
| Injected `random`  | Same delays every run, so tests can assert exact numbers              |
| `Retry-After`      | The server says when to come back; that beats your guess              |
| Retry budget       | Limits retries to a fraction of real traffic across the fleet         |

`Retry-After` has two formats: a number of seconds (`120`) or an HTTP date (`Wed, 16 Dec 2026 09:00:30 GMT`). `response.headers.get('retry-after')` returns `string | null`.

> **In production:** during a full outage, naive "3 retries each" sends four times the normal load to the sick service. A budget (for example, retries at most 10% of requests) keeps a blip from becoming an outage. Service meshes call this a retry budget too.

### Walkthrough step 2 code

```ts
/**
 * Module 06 · Code-along 2 — Backoff, jitter, Retry-After and retry budgets
 *
 * Run it:    npm run lab -- 06 walk 2
 * Check it:  npm run typecheck
 */

// STEP 2.1 — Exponential growth, then a cap. Without the cap, attempt 10 waits 51 seconds.
const baseMs = 100;
const capMs = 2_000;
for (let attempt = 1; attempt <= 7; attempt++) {
  const exponential = baseMs * 2 ** (attempt - 1);
  console.log(
    '2.1 attempt',
    attempt,
    'ceiling',
    Math.min(capMs, exponential),
    `(raw ${exponential})`,
  );
}

// STEP 2.2 — Jitter spreads clients out. random is injected so the output is repeatable.
const clientRandoms = [0.12, 0.87, 0.45, 0.03, 0.66];
const ceiling = 800;
const noJitter = clientRandoms.map(() => ceiling);
const fullJitter = clientRandoms.map((r) => Math.floor(r * ceiling));
console.log('2.2 no jitter:  ', noJitter.join(' '));
console.log('2.2 full jitter:', fullJitter.join(' '));

// STEP 2.3 — Honour Retry-After: seconds ("120") or an HTTP date. The server knows best.
function retryAfterMs(
  header: string | null,
  nowMs: number,
): number | undefined {
  if (header === null || header.trim() === '') return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1_000);
  const at = Date.parse(header);
  return Number.isNaN(at) ? undefined : Math.max(0, at - nowMs);
}
const now = Date.parse('2026-12-16T09:00:00Z');
for (const header of [
  '120',
  '0',
  'Wed, 16 Dec 2026 09:00:30 GMT',
  'soon',
  null,
]) {
  console.log('2.3', JSON.stringify(header), '->', retryAfterMs(header, now));
}

// TRY 2.3 — call retryAfterMs(undefined, now). What does the checker say?
// retryAfterMs(undefined, now);

// STEP 2.4 — A retry budget: retries may add at most 10% extra load (but always allow a few).
class RetryBudget {
  #requests = 0;
  #retries = 0;
  constructor(
    readonly ratio: number,
    readonly minRetries: number,
  ) {}
  recordRequest(): void {
    this.#requests += 1;
  }
  tryRetry(): boolean {
    const allowed = Math.max(this.minRetries, this.#requests * this.ratio);
    if (this.#retries >= allowed) return false;
    this.#retries += 1;
    return true;
  }
}

// An outage: 100 requests, every one fails. Naive policy: 3 retries each. Budgeted: ask first.
const budget = new RetryBudget(0.1, 3);
let budgetedRetries = 0;
for (let request = 0; request < 100; request++) {
  budget.recordRequest();
  for (let retry = 0; retry < 3; retry++) {
    if (!budget.tryRetry()) break;
    budgetedRetries += 1;
  }
}
console.log('2.4 naive:   ', 100 + 100 * 3, 'calls hit the sick service');
console.log(
  '2.4 budgeted:',
  100 + budgetedRetries,
  'calls hit the sick service',
);
```

Output:

```
2.1 attempt 1 ceiling 100 (raw 100)
2.1 attempt 2 ceiling 200 (raw 200)
2.1 attempt 3 ceiling 400 (raw 400)
2.1 attempt 4 ceiling 800 (raw 800)
2.1 attempt 5 ceiling 1600 (raw 1600)
2.1 attempt 6 ceiling 2000 (raw 3200)
2.1 attempt 7 ceiling 2000 (raw 6400)
2.2 no jitter:   800 800 800 800 800
2.2 full jitter: 96 696 360 24 528
2.3 "120" -> 120000
2.3 "0" -> 0
2.3 "Wed, 16 Dec 2026 09:00:30 GMT" -> 30000
2.3 "soon" -> undefined
2.3 null -> undefined
2.4 naive:    400 calls hit the sick service
2.4 budgeted: 110 calls hit the sick service
```

TRY 2.3: `TS2345: Argument of type 'undefined' is not assignable to parameter of type 'string | null'.`

---

## 3. Idempotency keys

A timeout means **unknown**, not **failed**. The server may have done the work and the response got lost. Retrying a non-idempotent call can do the work twice: two charges, two incidents, two VMs.

| Method          | Idempotent? | Retry as-is?                 |
| --------------- | ----------- | ---------------------------- |
| `GET`, `HEAD`   | yes         | yes                          |
| `PUT`, `DELETE` | yes         | yes                          |
| `POST`, `PATCH` | no          | only with an idempotency key |

**The rule:** generate the key **once per operation**, before the retry loop, and send it with every attempt (often as an `Idempotency-Key` header). The server stores the first result under that key and returns it again for repeats. A new key per attempt is no key at all.

### Walkthrough step 3 code

```ts
/**
 * Module 06 · Code-along 3 — Idempotency keys make retries safe
 *
 * Run it:    npm run lab -- 06 walk 3
 * Check it:  npm run typecheck
 */
import { randomUUID } from 'node:crypto';

type Charge = { id: string; orderId: string; amountCents: number };
type ChargeRequest = { orderId: string; amountCents: number };

// A fake payments-api. The FIRST response is lost after the charge was made: the classic timeout.
function createPaymentsApi() {
  const charges: Charge[] = [];
  const byKey = new Map<string, Charge>();
  let loseNextResponse = true;
  return {
    charges,
    async charge(
      request: ChargeRequest,
      idempotencyKey?: string,
    ): Promise<Charge> {
      const seen =
        idempotencyKey === undefined ? undefined : byKey.get(idempotencyKey);
      if (seen) return seen;
      const charge = { id: `ch_${charges.length + 1}`, ...request };
      charges.push(charge);
      if (idempotencyKey !== undefined) byKey.set(idempotencyKey, charge);
      if (loseNextResponse) {
        loseNextResponse = false;
        throw new Error('ETIMEDOUT: response lost');
      }
      return charge;
    },
  };
}

async function withOneRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    console.log('    attempt 1 failed:', String(error), '-> retrying');
    return fn();
  }
}

const order: ChargeRequest = { orderId: 'ord-7f3a', amountCents: 4_999 };

// STEP 3.1 — The problem: retrying a POST without a key charges the customer twice.
const naive = createPaymentsApi();
await withOneRetry(() => naive.charge(order));
console.log('3.1 no key:      charges =', naive.charges.length);

// STEP 3.2 — One key per OPERATION, reused by every attempt. The server dedupes.
const safe = createPaymentsApi();
const key = randomUUID();
const result = await withOneRetry(() => safe.charge(order, key));
console.log(
  '3.2 same key:    charges =',
  safe.charges.length,
  'returned',
  result.id,
);

// TRY 3.2 — a request without an amount. What does the checker say?
// await safe.charge({ orderId: 'ord-7f3a' }, key);

// STEP 3.3 — The bug to spot in review: a new key per ATTEMPT is no key at all.
const buggy = createPaymentsApi();
await withOneRetry(() => buggy.charge(order, randomUUID()));
console.log('3.3 key/attempt: charges =', buggy.charges.length);

// STEP 3.4 — Which HTTP methods are safe to retry as-is?
const methods: Record<string, boolean> = {
  GET: true,
  HEAD: true,
  PUT: true,
  DELETE: true,
  POST: false,
  PATCH: false,
};
for (const [method, idempotent] of Object.entries(methods)) {
  console.log(
    '3.4',
    method.padEnd(6),
    idempotent ? 'retry freely' : 'retry only with an idempotency key',
  );
}
```

Output:

```
    attempt 1 failed: Error: ETIMEDOUT: response lost -> retrying
3.1 no key:      charges = 2
    attempt 1 failed: Error: ETIMEDOUT: response lost -> retrying
3.2 same key:    charges = 1 returned ch_1
    attempt 1 failed: Error: ETIMEDOUT: response lost -> retrying
3.3 key/attempt: charges = 2
3.4 GET    retry freely
3.4 HEAD   retry freely
3.4 PUT    retry freely
3.4 DELETE retry freely
3.4 POST   retry only with an idempotency key
3.4 PATCH  retry only with an idempotency key
```

TRY 3.2: `TS2345: Argument of type '{ orderId: string; }' is not assignable to parameter of type 'ChargeRequest'.` followed by `Property 'amountCents' is missing in type '{ orderId: string; }' but required in type 'ChargeRequest'.`

---

## 4. Injected clocks, bulkheads and fallbacks

### Inject time

Code that calls `Date.now()`, `setTimeout` or `Math.random()` directly can only be tested by waiting, and tests that wait are slow and flaky. Pass them in instead:

| Dependency | Production value                                     | Test value                          |
| ---------- | ---------------------------------------------------- | ----------------------------------- |
| `now`      | `Date.now`                                           | `() => clock` (a variable you move) |
| `sleep`    | `(ms) => setTimeout(ms)` from `node:timers/promises` | records `ms`, returns at once       |
| `random`   | `Math.random`                                        | `() => 0.5`, or a fixed list        |

### Bulkheads and fallbacks

| Pattern              | What it does                                                       | Example                                 |
| -------------------- | ------------------------------------------------------------------ | --------------------------------------- |
| Bulkhead             | At most N calls in flight to one dependency; extra calls fail fast | Reporting can't use up every connection |
| Fallback             | Serve something useful when the dependency fails                   | Last known stock levels                 |
| Graceful degradation | Keep the core working with less                                    | Checkout works, recommendations hidden  |

A fallback must **announce itself** (`degraded: true`, a metric, a log line). A silent fallback hides an outage.

### Walkthrough step 4 code

```ts
/**
 * Module 06 · Code-along 4 — Injected clocks, bulkheads and fallbacks
 *
 * Run it:    npm run lab -- 06 walk 4
 * Check it:  npm run typecheck
 */
import { setTimeout as delay } from 'node:timers/promises';

// STEP 4.1 — Inject the clock. "Don't page twice for the same service within 5 minutes."
type Clock = () => number;

function createPager(now: Clock, quietMs: number) {
  const lastPaged = new Map<string, number>();
  return (service: string): 'paged' | 'suppressed' => {
    const last = lastPaged.get(service);
    if (last !== undefined && now() - last < quietMs) return 'suppressed';
    lastPaged.set(service, now());
    return 'paged';
  };
}

let fakeNow = 0;
const page = createPager(() => fakeNow, 5 * 60_000);
const events: Array<[number, string]> = [
  [0, 'payments-api'],
  [60_000, 'payments-api'],
  [90_000, 'checkout-api'],
  [299_999, 'payments-api'],
  [300_000, 'payments-api'],
];
for (const [at, service] of events) {
  fakeNow = at;
  console.log('4.1', `t=${at / 1000}s`.padEnd(10), service, page(service));
}

// STEP 4.2 — Inject sleep. A poller that waits between checks; the test version never waits.
async function pollUntilHealthy(
  check: () => Promise<boolean>,
  sleep: (ms: number) => Promise<void>,
  intervalMs: number,
  maxPolls: number,
): Promise<number | 'gave-up'> {
  for (let poll = 1; poll <= maxPolls; poll++) {
    if (await check()) return poll;
    if (poll < maxPolls) await sleep(intervalMs);
  }
  return 'gave-up';
}

const answers = [false, false, true];
const slept: number[] = [];
const polls = await pollUntilHealthy(
  async () => answers.shift() ?? false,
  async (ms) => {
    slept.push(ms);
  },
  5_000,
  10,
);
console.log('4.2 healthy on poll', polls, 'after fake sleeps', slept);

// STEP 4.3 — A bulkhead: at most `limit` calls in flight to one dependency. Extra calls fail fast.
class Bulkhead {
  #active = 0;
  constructor(readonly limit: number) {}
  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.#active >= this.limit) throw new Error('bulkhead full');
    this.#active += 1;
    try {
      return await fn();
    } finally {
      this.#active -= 1;
    }
  }
}

const reports = new Bulkhead(2);
// TRY 4.3 — raise the limit at runtime. What does the checker say?
// reports.limit = 5;
const results = await Promise.allSettled(
  [1, 2, 3, 4, 5].map((n) =>
    reports.run(async () => {
      await delay(20);
      return `report ${n}`;
    }),
  ),
);
console.log(
  '4.3',
  results.map((r) =>
    r.status === 'fulfilled' ? r.value : `rejected: ${String(r.reason)}`,
  ),
);

// STEP 4.4 — Fallback and graceful degradation: serve the last good answer, and say so.
type Degradable<T> = { value: T; degraded: boolean };

async function withFallback<T>(
  primary: () => Promise<T>,
  fallback: () => T,
): Promise<Degradable<T>> {
  try {
    return { value: await primary(), degraded: false };
  } catch {
    return { value: fallback(), degraded: true };
  }
}

let lastGoodStock: Record<string, number> = { BOOK: 8, PEN: 0 };
let inventoryUp = true;
const fetchStock = async (): Promise<Record<string, number>> => {
  if (!inventoryUp) throw new Error('inventory-api 503');
  lastGoodStock = { BOOK: 7, PEN: 12 };
  return lastGoodStock;
};

console.log('4.4', await withFallback(fetchStock, () => lastGoodStock));
inventoryUp = false;
console.log('4.4', await withFallback(fetchStock, () => lastGoodStock));
```

Output:

```
4.1 t=0s       payments-api paged
4.1 t=60s      payments-api suppressed
4.1 t=90s      checkout-api paged
4.1 t=299.999s payments-api suppressed
4.1 t=300s     payments-api paged
4.2 healthy on poll 3 after fake sleeps [ 5000, 5000 ]
4.3 [
  'report 1',
  'report 2',
  'rejected: Error: bulkhead full',
  'rejected: Error: bulkhead full',
  'rejected: Error: bulkhead full'
]
4.4 { value: { BOOK: 7, PEN: 12 }, degraded: false }
4.4 { value: { BOOK: 7, PEN: 12 }, degraded: true }
```

TRY 4.3: `TS2540: Cannot assign to 'limit' because it is a read-only property.`

---

## 5. The circuit breaker

Retries handle blips. A breaker handles outages: it stops calling a dependency that keeps failing, and checks now and then whether it has recovered.

```
            failures >= threshold
   CLOSED ─────────────────────────► OPEN ── call() → CircuitOpenError (fn NOT called)
     ▲                                 │
     │ trial succeeds                  │ now() - openedAt >= resetTimeoutMs
     │                                 ▼
     └──────────────────────────── HALF-OPEN ── one trial call; others → CircuitOpenError
                                       │
                                       └── trial fails → OPEN again (timer restarts from now)
```

| State       | `call(fn)` does                                       | Leaves when                                     |
| ----------- | ----------------------------------------------------- | ----------------------------------------------- |
| `closed`    | Calls `fn`; counts consecutive failures               | `failureThreshold` failures in a row → `open`   |
| `open`      | Throws `CircuitOpenError` at once; `fn` is not called | `resetTimeoutMs` has passed → `half-open`       |
| `half-open` | Lets **one** trial call through                       | Trial succeeds → `closed`; trial fails → `open` |

**Combining retry and breaker.** A common choice: `retry(() => breaker.call(fn), { isRetryable })` where `isRetryable` returns `false` for `CircuitOpenError`. Each attempt is counted by the breaker, and once it opens the retry loop stops at once.

> **In production:** log every state change (closed → open is worth a warning) and export it as a metric. "Breaker open for payments-api" is a much better page than a thousand timeout errors.

---

## Common errors

| You see                                                  | It means                                                   | Fix                                             |
| -------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------- |
| `fn` runs one time too few                               | `retries` counted as total attempts                        | `retries` is extra attempts after the first     |
| Delays like `99.9`                                       | No rounding                                                | `Math.floor`                                    |
| Tests take seconds, or vary between runs                 | Real `setTimeout` or `Math.random` inside the code         | Use the injected `sleep` and `random`           |
| A 404 is retried three times                             | No classification, or `isRetryable` returns `true` for all | Retry only 5xx (not 501), 408, 429, network     |
| Double charges after timeouts                            | Retried POST without an idempotency key                    | One key per operation, reused by every attempt  |
| `TimeoutError: The operation was aborted due to timeout` | `AbortSignal.timeout` fired                                | Expected; classify it as retryable if safe      |
| Breaker never half-opens                                 | State stored, never recomputed from the clock              | Compute `half-open` from `openedAt` and `now()` |

---

## Recall questions

1. Which of these do you retry: 503, 404, 429, `ECONNRESET`, 501?
2. With `retries: 2`, what is the most times `fn` can run?
3. `baseDelayMs: 100`, `maxDelayMs: 1000`, `random` always returns `0.5`. What are the first four delays?
4. Why add jitter if exponential backoff already spaces retries out?
5. A server answers `429` with `Retry-After: 30`. What should the client do?
6. Why must an idempotency key be created outside the retried function?
7. What does a circuit breaker do while it is open? When does it let a call through again?
8. Why do `retry` and `CircuitBreaker` take `sleep`, `random` and `now` as parameters?

<details>
<summary>Answers</summary>

1. Retry 503, 429 and `ECONNRESET`. Don't retry 404 or 501.
2. Three: the first attempt plus two retries.
3. 50, 100, 200, 400 (half of 100, 200, 400, 800).
4. Without jitter, clients that failed together retry together, at exactly the same moments: a thundering herd. Jitter spreads them out.
5. Wait 30 seconds (capped at a sensible maximum) instead of using its own backoff delay.
6. A new key per attempt means the server sees each attempt as a new operation, so it can do the work twice.
7. It throws `CircuitOpenError` immediately without calling the dependency. After `resetTimeoutMs` it becomes half-open and lets one trial call through.
8. So tests are deterministic and instant: no real waiting, the same delays every run, and time that the test controls.

</details>

## Further reading

- [MDN: AbortSignal.timeout()](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static) and [AbortSignal.any()](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/any_static)
- [MDN: Retry-After](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Retry-After)
- [MDN: Idempotent HTTP methods](https://developer.mozilla.org/en-US/docs/Glossary/Idempotent)
- [MDN: HTTP response status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Status)
- [Node.js: Timers promises API](https://nodejs.org/docs/latest-v24.x/api/timers.html#timers-promises-api) and [crypto.randomUUID()](https://nodejs.org/docs/latest-v24.x/api/crypto.html#cryptorandomuuidoptions)
- [TypeScript Handbook: Discriminated unions and exhaustiveness](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#exhaustiveness-checking)
