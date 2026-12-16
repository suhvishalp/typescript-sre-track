# Module 04 study notes · Asynchronous programming

[Module lab](README.md)

These notes follow the code-along in order. Each section has the idea, a table or example, and the finished code from the walkthrough so you can catch up or revise. Timings in the outputs are real but rounded; yours may differ by a few milliseconds.

---

## 1. Callbacks → promises → async/await

| Style           | Looks like                                     | Errors                               |
| --------------- | ---------------------------------------------- | ------------------------------------ |
| Callback        | `pingCallback(name, (error, status) => { … })` | Checked by hand in every callback    |
| Promise         | `ping(name).then((status) => …).catch(…)`      | One `.catch` for the chain           |
| `async`/`await` | `const status = await ping(name);`             | `try`/`catch`, like synchronous code |

- A **promise** is a placeholder for a value that arrives later. It is pending, then fulfilled (with a value) or rejected (with an error).
- Wrap a callback API **once**, at the edge, with `new Promise((resolve, reject) => …)`. For Node's own error-first callbacks, `util.promisify` does it for you.
- `await` pauses only the current `async` function. The rest of the program keeps running.
- An `async` function always returns a promise. Forgetting `await` gives you a `Promise<T>` where you wanted a `T`, and TypeScript reports `TS2322` when the types don't match.

| Python                   | Go                              | Node.js / TypeScript       |
| ------------------------ | ------------------------------- | -------------------------- |
| `async def` / `await`    | goroutine + channel             | `async function` / `await` |
| `asyncio.gather(*tasks)` | `sync.WaitGroup`                | `Promise.all(promises)`    |
| `asyncio.Semaphore(n)`   | buffered channel as a semaphore | a worker pool (section 4)  |
| `asyncio.wait_for(t, s)` | `context.WithTimeout`           | `AbortSignal.timeout(ms)`  |
| task cancellation        | `context.WithCancel`            | `AbortController`          |

## 2. The event loop

Node runs your JavaScript on **one thread**. While your code runs, nothing else runs. When it yields (finishes, or reaches an `await`), Node runs queued work in this order:

| Order | Queue                     | Filled by                                                          |
| ----- | ------------------------- | ------------------------------------------------------------------ |
| 1     | the rest of the sync code | the code that is running now                                       |
| 2     | `process.nextTick` queue  | `process.nextTick(fn)`                                             |
| 3     | promise microtasks        | `.then` callbacks, code after an `await`                           |
| 4     | event loop phases         | timers (`setTimeout`), I/O callbacks, `setImmediate`, close events |

Two facts matter more than the phase names:

1. **Microtasks run before any timer or I/O callback.**
2. **Nothing runs while sync code runs.** A timer due in 10 ms fires late if the thread is busy. This delay is called **event loop lag**.

Don't write code that depends on `setTimeout(fn, 0)` vs `setImmediate(fn)` order. It depends on which phase you are in.

> **In production:** a Node service parses a 200 MB JSON response with `JSON.parse`. For 200 ms the process answers nothing, including its own `/healthz`. The orchestrator marks it unhealthy and restarts it, even though average CPU looks low. If health checks time out on a Node service, suspect a blocked event loop.

### Walkthrough step 1 code

```ts
import { setTimeout as sleep } from 'node:timers/promises';

type Health = 'ok' | 'degraded' | 'down';
const fleet: Record<string, Health> = {
  'checkout-api': 'ok',
  'inventory-api': 'degraded',
};

// A callback-style API, the way older Node libraries look: error first, result second.
function pingCallback(
  service: string,
  done: (error: Error | null, status?: Health) => void,
): void {
  setTimeout(() => {
    const status = fleet[service];
    if (status === undefined) done(new Error(`unknown service ${service}`));
    else done(null, status);
  }, 20);
}

// STEP 1.1 — callbacks: the result arrives later, inside the function you passed.
pingCallback('checkout-api', (error, status) => {
  if (error) console.log('1.1 callback error:', error.message);
  else console.log('1.1 callback status:', status);
});
console.log('1.1 this line prints first');
await sleep(50);

// STEP 1.2 — wrap it once in a Promise; resolve on success, reject on error.
function ping(service: string): Promise<Health> {
  return new Promise((resolve, reject) => {
    pingCallback(service, (error, status) => {
      if (error || status === undefined)
        reject(error ?? new Error('no status'));
      else resolve(status);
    });
  });
}
ping('inventory-api').then((status) => console.log('1.2 then:', status));
await sleep(50);

// STEP 1.3 — async/await: reads top to bottom; try/catch handles rejections.
async function report(service: string): Promise<string> {
  try {
    const status = await ping(service);
    return `${service} is ${status}`;
  } catch (error) {
    return `${service} check failed: ${(error as Error).message}`;
  }
}
console.log('1.3', await report('checkout-api'));
console.log('1.3', await report('search-api'));

// STEP 1.4 — the event loop. Inside a callback (a timer, a request handler, a file read)
// the order is: the rest of the sync code → nextTick → promise microtasks → later phases.
const order: string[] = [];
setTimeout(() => {
  setTimeout(() => order.push('timeout'), 0);
  setImmediate(() => order.push('immediate'));
  Promise.resolve().then(() => order.push('promise'));
  process.nextTick(() => order.push('nextTick'));
  order.push('sync');
}, 0);
await sleep(20);
console.log('1.4 order:', order.join(' → '));

// STEP 1.5 — blocking the loop: a timer due in 10 ms fires late if sync code hogs the thread.
const scheduled = performance.now();
const lag = new Promise<number>((resolve) =>
  setTimeout(() => resolve(performance.now() - scheduled), 10),
);
const busyUntil = performance.now() + 200;
while (performance.now() < busyUntil) {
  // simulate JSON.parse on a 200 MB payload, or a sync crypto call
}
console.log(
  '1.5 timer due after 10 ms fired after ~',
  Math.round((await lag) / 100) * 100,
  'ms',
);

// TRY 1.2 — TS2322: Type 'Promise<Health>' is not assignable to type 'Health'. (You forgot await.)
// const direct: Health = ping('checkout-api');
```

Real output:

```
1.1 this line prints first
1.1 callback status: ok
1.2 then: degraded
1.3 checkout-api is ok
1.3 search-api check failed: unknown service search-api
1.4 order: sync → nextTick → promise → immediate → timeout
1.5 timer due after 10 ms fired after ~ 200 ms
```

---

## 3. Sequential vs parallel, and the combinators

- **Sequential:** `for (…) { await check(…) }`. Total time = the **sum**. Use it on purpose, for example for a rolling restart one pod at a time.
- **Parallel:** call every function first (that starts the work), then wait once. Total time = the **slowest**.

| Combinator               | Settles when                         | Result                                                                         | Use it for                              |
| ------------------------ | ------------------------------------ | ------------------------------------------------------------------------------ | --------------------------------------- |
| `Promise.all(ps)`        | all fulfil, or the **first** rejects | values in input order, or the first error                                      | "I need every one of these to continue" |
| `Promise.allSettled(ps)` | all settle                           | `{ status: 'fulfilled', value }` or `{ status: 'rejected', reason }` per input | Status pages, sweeps, reports           |
| `Promise.race(ps)`       | the first settles (either way)       | that value or error                                                            | A timeout around one call               |
| `Promise.any(ps)`        | the first **fulfils**                | that value, or an `AggregateError` if all reject                               | First healthy replica                   |

**None of them cancels anything.** When `race` or `all` settles early, the other operations keep running. To stop the work, use an `AbortSignal` (section 4).

### Walkthrough step 2 code

```ts
import { setTimeout as sleep } from 'node:timers/promises';

// A fake health check: waits `ms`, then resolves with the service name or rejects.
async function check(
  service: string,
  ms: number,
  fail = false,
): Promise<string> {
  await sleep(ms);
  if (fail) throw new Error(`${service}: 503 Service Unavailable`);
  return `${service} ok`;
}

function stopwatch(): () => number {
  const started = performance.now();
  return () => Math.round((performance.now() - started) / 50) * 50;
}

// STEP 2.1 — sequential: each await waits for the previous one. Total = sum.
let elapsed = stopwatch();
for (const service of ['checkout-api', 'inventory-api', 'payments-api']) {
  await check(service, 100);
}
console.log('2.1 sequential:', elapsed(), 'ms');

// STEP 2.2 — parallel: start all, then await all. Total = the slowest.
elapsed = stopwatch();
const results = await Promise.all([
  check('checkout-api', 100),
  check('inventory-api', 150),
  check('payments-api', 100),
]);
console.log('2.2 Promise.all:', elapsed(), 'ms', results);

// STEP 2.3 — Promise.all fails fast on the first rejection; allSettled never rejects.
try {
  await Promise.all([
    check('checkout-api', 50),
    check('payments-api', 20, true),
  ]);
} catch (error) {
  console.log('2.3 all rejected:', (error as Error).message);
}
const settled = await Promise.allSettled([
  check('checkout-api', 50),
  check('payments-api', 20, true),
]);
for (const outcome of settled) {
  if (outcome.status === 'fulfilled')
    console.log('2.3 fulfilled:', outcome.value);
  else console.log('2.3 rejected:', (outcome.reason as Error).message);
}

// STEP 2.4 — race: first to settle wins (either way). any: first to fulfil wins.
const timeout = (ms: number) =>
  sleep(ms).then(() => {
    throw new Error(`timed out after ${ms} ms`);
  });
try {
  await Promise.race([check('payments-api', 300), timeout(100)]);
} catch (error) {
  console.log('2.4 race:', (error as Error).message);
}
const firstHealthy = await Promise.any([
  check('replica-a', 80, true),
  check('replica-b', 120),
  check('replica-c', 200),
]);
console.log('2.4 any:', firstHealthy);
try {
  await Promise.any([
    check('replica-a', 10, true),
    check('replica-b', 20, true),
  ]);
} catch (error) {
  console.log(
    '2.4 any, all failed:',
    error instanceof AggregateError,
    (error as AggregateError).errors.length,
  );
}

// TRY 2.2 — TS2322: Type 'Promise<string>' is not assignable to type 'string'.
// const names: string[] = [check('checkout-api', 10)];
```

Real output:

```
2.1 sequential: 300 ms
2.2 Promise.all: 150 ms [ 'checkout-api ok', 'inventory-api ok', 'payments-api ok' ]
2.3 all rejected: payments-api: 503 Service Unavailable
2.3 fulfilled: checkout-api ok
2.3 rejected: payments-api: 503 Service Unavailable
2.4 race: timed out after 100 ms
2.4 any: replica-b ok
2.4 any, all failed: true 2
```

---

## 4. Errors, unhandled rejections, timeouts and cancellation

**Propagation.** A rejection travels up through every `await` until a `try`/`catch` handles it. Add context on the way with `new Error('what failed', { cause: error })`, the way Go wraps errors with `%w`.

**Unhandled rejections are fatal.** Since Node 15, a rejected promise that nobody handles crashes the process with exit code 1. The usual cause is a forgotten `await`, or a promise that was started and never collected. That's a good default: a loud failure in a cron job beats a silent one.

**Cancellation with signals:**

| Tool                               | What it gives you                                              |
| ---------------------------------- | -------------------------------------------------------------- |
| `new AbortController()`            | `controller.signal`, and `controller.abort(reason)` to fire it |
| `AbortSignal.timeout(ms)`          | A signal that fires by itself after `ms` (a `TimeoutError`)    |
| `AbortSignal.any([a, b])`          | A signal that fires when any of the given signals fires        |
| `signal.aborted` / `signal.reason` | Has it fired, and why                                          |

Many APIs accept `{ signal }`: `fetch`, `setTimeout` from `node:timers/promises`, `execFile` and `spawn`, `readFile`, `events.once`. When the signal fires, they reject with an error whose `name` is `'AbortError'`.

`race` stops **waiting**. `abort()` stops the **work**.

> **In production:** wire one `AbortController` to SIGINT and SIGTERM (module 03), and combine it with a per-request `AbortSignal.timeout`. Ctrl+C or a pod shutdown then cancels every in-flight request cleanly, and no single slow dependency can hang the run.

### Walkthrough step 3 code

```ts
import { execFile } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

// STEP 3.1 — a rejection travels up through every await until something catches it.
async function readReplicas(service: string): Promise<number> {
  await sleep(10);
  throw new Error(`config for ${service} has no "replicas" field`);
}
async function scale(service: string): Promise<void> {
  try {
    await readReplicas(service);
  } catch (error) {
    throw new Error(`scale ${service} failed`, { cause: error });
  }
}
try {
  await scale('inventory-api');
} catch (error) {
  const failure = error as Error;
  console.log(
    '3.1 caught:',
    failure.message,
    '← cause:',
    (failure.cause as Error).message,
  );
}

// STEP 3.2 — an unhandled rejection crashes Node (exit code 1). Proof, in a child process:
try {
  await execFileAsync(process.execPath, [
    '-e',
    "Promise.reject(new Error('nobody awaited me'))",
  ]);
} catch (error) {
  const failure = error as { code?: number; stderr?: string };
  const firstError = failure.stderr
    ?.split('\n')
    .find((line) => line.startsWith('Error'));
  console.log('3.2 child exit code:', failure.code, '·', firstError);
}

// STEP 3.3 — timers/promises + AbortSignal.timeout: a sleep that can be cut short.
const started = performance.now();
try {
  await sleep(1000, undefined, { signal: AbortSignal.timeout(100) });
} catch (error) {
  const ms = Math.round((performance.now() - started) / 50) * 50;
  console.log('3.3', (error as Error).name, `after ~${ms} ms`);
}

// A check that honours a signal, like fetch(url, { signal }) does.
async function slowCheck(
  service: string,
  ms: number,
  signal: AbortSignal,
): Promise<string> {
  await sleep(ms, undefined, { signal });
  return `${service} ok`;
}

// STEP 3.4 — AbortController: one switch cancels every in-flight check.
const controller = new AbortController();
setTimeout(() => controller.abort(new Error('operator pressed Ctrl+C')), 50);
const outcomes = await Promise.allSettled(
  ['checkout-api', 'inventory-api', 'payments-api'].map((s) =>
    slowCheck(s, 500, controller.signal),
  ),
);
console.log(
  '3.4',
  outcomes.map((o) => o.status).join(', '),
  '· reason:',
  String(controller.signal.reason),
);

// STEP 3.5 — AbortSignal.any: per-call timeout OR global cancel, whichever comes first.
const shutdown = new AbortController();
for (const [service, ms] of [
  ['checkout-api', 30],
  ['payments-api', 400],
] as const) {
  const signal = AbortSignal.any([shutdown.signal, AbortSignal.timeout(200)]);
  try {
    console.log('3.5', await slowCheck(service, ms, signal));
  } catch (error) {
    console.log('3.5', service, (error as Error).name);
  }
}

// TRY 3.2 — uncomment and run: steps 3.1–3.5 print, then the file dies with 'Error: nobody awaited me' and exit code 1.
// Promise.reject(new Error('nobody awaited me'));
// await sleep(10);
```

Real output:

```
3.1 caught: scale inventory-api failed ← cause: config for inventory-api has no "replicas" field
3.2 child exit code: 1 · Error: nobody awaited me
3.3 AbortError after ~100 ms
3.4 rejected, rejected, rejected · reason: Error: operator pressed Ctrl+C
3.5 checkout-api ok
3.5 payments-api AbortError
```

---

## 5. Bounded concurrency and async iteration

**Why cap concurrency?** `Promise.all(items.map(fn))` starts everything at once. With 5000 items that means HTTP 429s, exhausted sockets or file handles (`EMFILE`), or an overloaded dependency. A cleanup script can cause an incident.

**A worker pool:** start N workers. Each worker takes the next item from a shared queue as soon as it is free, until the queue is empty. Taking an item needs no lock: only one piece of JavaScript runs at a time, so two workers can never take the same item.

| Approach          | Peak in flight | Waits for                      |
| ----------------- | -------------- | ------------------------------ |
| `Promise.all`     | all items      | nothing; everything starts now |
| Batches of N      | N              | the slowest item in each batch |
| Pool of N workers | N              | only for a free slot           |

**Async iteration:**

- `async function*` is an async generator. It can `await` and `yield` values over time. `return` ends it.
- `for await (const x of source)` consumes any async iterable: async generators, `readline` interfaces, readable streams.
- `break` out of a `for await` stops the source and cleans it up (a `readline` interface closes its stream).

### Walkthrough step 4 code

```ts
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { setTimeout as sleep } from 'node:timers/promises';

// 12 cache keys to purge. The CDN API allows at most 3 calls at a time.
const keys = Array.from({ length: 12 }, (_, i) => `cart:${i + 1}`);
let inFlight = 0;
let peak = 0;
async function purge(key: string): Promise<string> {
  inFlight++;
  peak = Math.max(peak, inFlight);
  await sleep(20 + (key.length % 3) * 10);
  inFlight--;
  return key;
}

// STEP 4.1 — Promise.all over a big list starts everything at once.
await Promise.all(keys.map(purge));
console.log('4.1 Promise.all peak in flight:', peak);

// STEP 4.2 — a worker pool: N workers pull from one shared queue.
async function pool<T>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<unknown>,
): Promise<void> {
  const queue = [...items];
  async function worker(): Promise<void> {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
      await task(item);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
}
peak = 0;
const done: string[] = [];
await pool(keys, 3, async (key) => done.push(await purge(key)));
console.log('4.2 pool peak in flight:', peak, '· purged:', done.length);
console.log('4.2 finish order:', done.slice(0, 6).join(' '));

// STEP 4.3 — an async generator: produce values over time; for await consumes them.
async function* incidentPages(): AsyncGenerator<string[]> {
  const pages = [['INC-101', 'INC-102'], ['INC-103'], []];
  for (const page of pages) {
    await sleep(10); // pretend this is GET /incidents?page=N
    if (page.length === 0) return;
    yield page;
  }
}
for await (const page of incidentPages()) {
  console.log('4.3 page:', page.join(', '));
}

// STEP 4.4 — readline is an async iterable too; break stops reading early.
const log = [
  '2026-12-16T09:00:01.120Z checkout-api GET /cart 200 123ms req-7f3a',
  '2026-12-16T09:00:01.410Z payments-api POST /charge 502 3010ms req-7f3b',
  '2026-12-16T09:00:02.007Z inventory-api GET /items/42 200 88ms req-7f3c',
  '2026-12-16T09:00:02.300Z payments-api POST /charge 504 3002ms req-7f3d',
].join('\n');
const rl = createInterface({
  input: Readable.from([log]),
  crlfDelay: Infinity,
});
for await (const line of rl) {
  const [, service, , , status, , requestId] = line.split(' ');
  if (status?.startsWith('5')) {
    console.log('4.4 first 5xx:', service, status, requestId);
    break;
  }
}

// TRY 4.2 — TS2322: Type 'number' is not assignable to type 'Promise<unknown>'.
// await pool(keys, 3, (key) => key.length);
```

Real output:

```
4.1 Promise.all peak in flight: 12
4.2 pool peak in flight: 3 · purged: 12
4.2 finish order: cart:1 cart:2 cart:3 cart:4 cart:5 cart:6
4.3 page: INC-101, INC-102
4.3 page: INC-103
4.4 first 5xx: payments-api 502 req-7f3b
```

> **In production:** choosing the numbers. **Concurrency** is a politeness budget for the system you call: ask its owners or read its rate limits. **Timeout** is your definition of "too slow". Base it on real latency data: with an SLO of p95 < 300 ms, a 100 ms check timeout reports healthy instances as timing out and pages people for nothing.

---

## Common errors

| Message or symptom                                                             | Cause                                                        | Fix                                                         |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------ | ----------------------------------------------------------- |
| `TS2322: Type 'Promise<Health>' is not assignable to type 'Health'.`           | Missing `await`                                              | `await` the call inside an `async` function                 |
| `TS2322: Type 'number' is not assignable to type 'Promise<unknown>'.`          | Passed a sync function where an async one is expected        | Make it `async`, or return a promise                        |
| `TS2820: Type '"Up"' is not assignable to type '"up" \| "timeout" \| "down"'.` | Typo in a string literal union                               | Use the suggested literal                                   |
| The process exits with code 1 and prints an error you never caught             | Unhandled rejection                                          | `await` it, or collect it with `Promise.allSettled`         |
| A timer fires much later than scheduled                                        | Sync work blocks the event loop                              | Stream or chunk the work; move CPU work off the main thread |
| `Promise.all` result missing the healthy services                              | `all` rejects on the first failure                           | `Promise.allSettled`, or catch inside each task             |
| The script doesn't exit until a slow call finishes                             | `race` didn't cancel the loser, or a timer was never cleared | Abort with a signal; `clearTimeout` in `finally`            |

---

## Recall questions

1. What order do these print in: `console.log('A')`, `setTimeout(() => console.log('B'), 0)`, `Promise.resolve().then(() => console.log('C'))`, `console.log('D')`?
2. Three checks take 100 ms each. How long with `await` in a `for` loop? With `Promise.all`?
3. You check 50 services and one is down. Why is `Promise.all` the wrong tool, and what do you use?
4. Does `Promise.race([check(), timeout(100)])` stop the check when the timeout wins?
5. What happens in Node 24 when a promise rejects and nobody handles it?
6. What is the difference between `AbortSignal.timeout(200)` and `AbortSignal.any([shutdown.signal, AbortSignal.timeout(200)])`?
7. Why is a pool of 3 workers usually faster than batches of 3?
8. A health check on a Node service times out, but CPU usage looks low. What's a likely cause?

<details>
<summary>Answers</summary>

1. `A D C B`: sync code, then the promise microtask, then the timer.
2. About 300 ms sequentially (the sum); about 100 ms with `Promise.all` (the slowest).
3. `Promise.all` rejects on the first failure and you lose the other 49 answers. Use `Promise.allSettled`, or catch inside each check so every check returns a result.
4. No. `race` only stops waiting. The check keeps running unless you pass it a signal and abort that signal.
5. The process crashes with exit code 1.
6. The first fires only after 200 ms. The second fires after 200 ms **or** as soon as `shutdown.abort()` is called, whichever comes first.
7. A pool starts the next job as soon as any slot is free. Batches wait for the slowest job in each batch before starting the next batch.
8. The event loop is blocked by sync work (for example parsing a huge JSON payload), so the health check handler can't run.

</details>

## Further reading

- [Node.js: The Node.js event loop](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick)
- [Node.js: Don't block the event loop](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop)
- [Node.js: Timers promises API](https://nodejs.org/docs/latest-v24.x/api/timers.html#timers-promises-api)
- [Node.js: `AbortController` and `AbortSignal`](https://nodejs.org/docs/latest-v24.x/api/globals.html#class-abortcontroller)
- [MDN: Using promises](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises)
- [MDN: `Promise.allSettled`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled), [`Promise.any`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/any)
- [MDN: `for await...of`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/for-await...of)
- [TypeScript Handbook: More on functions (generics in callbacks)](https://www.typescriptlang.org/docs/handbook/2/functions.html)
