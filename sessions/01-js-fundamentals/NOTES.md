# Module 01 study notes · JavaScript Fundamentals

[Module lab](README.md)

These notes follow the code-along in order. Each section has the idea, a table or example, and the full code from the walkthrough so you can catch up or revise. Run any step with `npm run lab -- 01 walk <n>`.

---

## 1. Values, coercion and defaults

Everything an ops tool reads arrives as a **string**: log lines, environment variables, CLI flags, file contents, HTTP bodies. JavaScript converts strings to numbers (and back) whenever an operator asks it to. Learn the rules, then avoid relying on them.

JavaScript's primitive types: `string`, `number` (one type for integers and floats), `boolean`, `null`, `undefined`, `bigint`, `symbol`. Everything else is an object (arrays and functions included).

| Expression              | Result  | Why                                                   |
| ----------------------- | ------- | ----------------------------------------------------- |
| `'200' == 200`          | `true`  | `==` converts the string to a number first            |
| `'200' === 200`         | `false` | `===` never converts; different types are never equal |
| `'' == 0`               | `true`  | the empty string converts to `0`                      |
| `null == undefined`     | `true`  | the one special case; `x == null` catches both        |
| `Number('')`            | `0`     | an empty env var silently becomes a real zero         |
| `Number('300ms')`       | `NaN`   | `Number` is all or nothing                            |
| `parseInt('300ms', 10)` | `300`   | `parseInt` reads leading digits and drops the rest    |
| `parseInt('1e3', 10)`   | `1`     | ... which is also how it gets this wrong              |
| `NaN === NaN`           | `false` | use `Number.isNaN(x)`                                 |
| `'5' * '2'`             | `10`    | `*` only works on numbers, so both convert            |
| `'5' + 2`               | `'52'`  | `+` prefers strings: `retries + 1` can become `'31'`  |

Compared with other languages: Bash makes you choose (`-eq` for numbers, `=` for strings). Python refuses to compare `'200' == 200` as equal. JavaScript converts silently.

### Truthiness, `||` and `??`

Six values are **falsy**: `0`, `''`, `null`, `undefined`, `NaN`, `false`. Everything else is truthy, including `'0'`, `'false'`, `[]` and `{}`.

| Operator | Falls back when the left side is | `0 ?? 3` / `0 \|\| 3`  |
| -------- | -------------------------------- | ---------------------- |
| `\|\|`   | any falsy value                  | `3` (the zero is lost) |
| `??`     | only `null` or `undefined`       | `0`                    |

### Walkthrough step 1 code

```js
// Given: raw strings, as they arrive from a log line, an env var and a CLI flag.
const rawStatus = '200';
const rawRetries = '';
const rawTimeout = '300ms';

// STEP 1.1 — typeof, == and ===.
console.log('1.1', typeof rawStatus, rawStatus == 200, rawStatus === 200);
console.log('1.1', '' == 0, null == undefined, null === undefined);

// STEP 1.2 — Turning strings into numbers.
console.log(
  '1.2 Number',
  Number(rawStatus),
  Number(rawRetries),
  Number(rawTimeout),
);
console.log(
  '1.2 parseInt',
  parseInt(rawTimeout, 10),
  parseInt('1e3', 10),
  parseInt('0x1F', 10),
);
console.log('1.2 NaN', Number('abc'), NaN === NaN, Number.isNaN(Number('abc')));

// TRY 1.2 — uncomment: predict both lines first.
// console.log('TRY 1.2', '5' * '2', '5' + 2);

// STEP 1.3 — A strict parser: digits only, or undefined.
function toCount(raw) {
  if (!/^\d+$/.test(raw)) return undefined;
  return Number(raw);
}
console.log('1.3', toCount('3'), toCount(''), toCount('3ms'), toCount('0'));

// STEP 1.4 — Truthiness, || and ??.
const env = { RETRIES: '0', TIMEOUT_MS: '' }; // pretend this is process.env
console.log('1.4 falsy', [0, '', null, undefined, NaN, false].map(Boolean));
console.log('1.4 truthy', ['0', 'false', [], {}].map(Boolean));
const retriesOr = toCount(env.RETRIES) || 3;
const retriesNullish = toCount(env.RETRIES) ?? 3;
const timeoutMs = toCount(env.TIMEOUT_MS) ?? 5000;
console.log('1.4', { retriesOr, retriesNullish, timeoutMs });
```

Output:

```
given: 200  300ms
1.1 string true false
1.1 true true false
1.2 Number 200 0 NaN
1.2 parseInt 300 1 0
1.2 NaN NaN false true
1.3 3 undefined undefined 0
1.4 falsy [ false, false, false, false, false, false ]
1.4 truthy [ true, true, true, true ]
1.4 { retriesOr: 3, retriesNullish: 0, timeoutMs: 5000 }
```

(The `given:` line comes from your starter file only.) `TRY 1.2` prints `TRY 1.2 10 52`.

> **In production:** `RETRIES=0` is an operator turning retries off during an incident because they amplify load. `Number(process.env.RETRIES) || 3` turns it back on. Parse strictly so "missing" becomes `undefined`, then default with `??`.

---

## 2. Objects, arrays, functions and closures

| Feature                 | Example                                  | Note                                                   |
| ----------------------- | ---------------------------------------- | ------------------------------------------------------ |
| Destructuring an object | `const { name, retries = 0 } = target`   | the default applies only when the value is `undefined` |
| Destructuring an array  | `const [first, , third] = statuses`      | an empty slot skips an item                            |
| Spread into an object   | `{ ...defaults, ...target }`             | later keys win: defaults, then overrides               |
| Spread is shallow       | `{ ...defaults }.tags === defaults.tags` | nested arrays and objects are shared                   |
| Deep copy               | `structuredClone(defaults)`              | built in to Node                                       |
| Arrow function          | `(status) => status >= 500`              | functions are values; pass them by name                |
| Array pipeline          | `filter`, `map`, `reduce`                | like `grep \| awk \| sort \| uniq -c`                  |

Object keys are always strings: counting statuses with `reduce` gives `{ '200': 3, ... }`.

A **closure** is a function that keeps access to the variables around it after the outer function has returned. Each call of the outer function creates fresh, private variables.

### Walkthrough step 2 code

```js
// Given: one health-check target, some defaults, and recent status codes.
const target = {
  name: 'checkout-api',
  url: 'http://localhost:4020/services/checkout-api/health',
  timeoutMs: 2000,
};
const defaults = { timeoutMs: 5000, retries: 2, tags: ['tier-1'] };
const statuses = [200, 200, 503, 200, 429];

// STEP 2.1 — Destructuring with defaults.
const { name, timeoutMs, retries = 0 } = target;
const [first, , third] = statuses;
console.log('2.1', name, timeoutMs, retries, first, third);

// STEP 2.2 — Spread: later keys win, and copies are shallow.
const merged = { ...defaults, ...target };
console.log('2.2 merged', merged);
const copy = { ...defaults };
copy.tags.push('paged');
console.log('2.2 shallow', defaults.tags);
const deep = structuredClone(defaults);
deep.tags.push('night-shift');
console.log('2.2 deep', defaults.tags, deep.tags);

// STEP 2.3 — Arrow functions and array methods.
const isError = (status) => status >= 500;
const errorCount = statuses.filter(isError).length;
const classes = statuses.map((status) => `${Math.floor(status / 100)}xx`);
const perStatus = statuses.reduce((counts, status) => {
  counts[status] = (counts[status] ?? 0) + 1;
  return counts;
}, {});
console.log('2.3', errorCount, classes, perStatus);

// STEP 2.4 — Closures: state that only the returned functions can reach.
function createRateTracker(windowSize) {
  const recent = [];
  return {
    record(ok) {
      recent.push(ok);
      if (recent.length > windowSize) recent.shift();
    },
    errorRate() {
      if (recent.length === 0) return 0;
      return recent.filter((ok) => !ok).length / recent.length;
    },
  };
}
const tracker = createRateTracker(4);
for (const status of statuses) tracker.record(!isError(status));
const other = createRateTracker(4);
console.log('2.4', tracker.errorRate(), other.errorRate());

// TRY 2.4 — uncomment: can you reach the array from outside?
// console.log('TRY 2.4', tracker.recent);
```

Output:

```
2.1 checkout-api 2000 0 200 503
2.2 merged {
  timeoutMs: 2000,
  retries: 2,
  tags: [ 'tier-1' ],
  name: 'checkout-api',
  url: 'http://localhost:4020/services/checkout-api/health'
}
2.2 shallow [ 'tier-1', 'paged' ]
2.2 deep [ 'tier-1', 'paged' ] [ 'tier-1', 'paged', 'night-shift' ]
2.3 1 [ '2xx', '2xx', '5xx', '2xx', '4xx' ] { '200': 3, '429': 1, '503': 1 }
2.4 0.25 0
```

`TRY 2.4` prints `TRY 2.4 undefined`: `recent` is not reachable from outside.

> **In production:** mutating a shared defaults object is how one target's override leaks into every target. Treat config as read-only and build new objects with spread.

---

## 3. ES modules, JSON and errors

**ES modules (ESM)** are the standard module system: `export` in one file, `import` in another. In Node ESM a relative import names the real file, extension included (`./lib/slo.mjs`). This repo's `package.json` has `"type": "module"`, so `.js` files are ESM too. In TypeScript source you write `./log-line.js` for a file that is `log-line.ts` on disk, because the import names the file Node runs after the build. Older code uses CommonJS (`require`, `module.exports`).

| Export kind | In the module                        | In the importer                       |
| ----------- | ------------------------------------ | ------------------------------------- |
| Named       | `export const SLO = ...`             | `import { SLO } from './lib/slo.mjs'` |
| Default     | `export default function isLatency…` | `import isLatencyBreach from '...'`   |

`JSON.parse(text)` turns text into values and throws a `SyntaxError` on bad input. `JSON.stringify(value)` turns values into text.

| Construct                        | Behaviour                                                       |
| -------------------------------- | --------------------------------------------------------------- |
| `try { } catch (error) { }`      | `error` can be anything that was thrown; usually an `Error`     |
| `finally { }`                    | runs on every path, even after `return`; release resources here |
| `new Error(msg, { cause: err })` | adds context and keeps the original error                       |
| an uncaught error                | Node prints the stack (and the cause) and exits with code `1`   |

Similar ideas elsewhere: Go's `fmt.Errorf("...: %w", err)`, Python's `raise NewError(...) from err`.

### Walkthrough step 3 code

The helper module `walkthrough/lib/slo.mjs`:

```js
export const SLO = { availability: 0.999, p95LatencyMs: 300 };

export function statusClass(status) {
  return `${Math.floor(status / 100)}xx`;
}

export default function isLatencyBreach(p95Ms) {
  return p95Ms >= SLO.p95LatencyMs;
}
```

The code-along:

```js
// STEP 3.1 — Import from another module (imports always sit at the top).
import isLatencyBreach, { SLO, statusClass } from './lib/slo.mjs';

console.log('3.1', SLO.p95LatencyMs, statusClass(503), isLatencyBreach(420));

// Given: health endpoint bodies as raw text.
const okBody =
  '{"status":"ok","version":"1.4.2","checks":{"db":"ok","cache":"ok"}}';
const brokenBody = '{"status":"ok",';

// STEP 3.2 — JSON text in, objects out, and back again.
const health = JSON.parse(okBody);
console.log('3.2', health.status, health.checks.cache, typeof health);
console.log('3.2', JSON.stringify({ service: 'checkout-api', up: true }));

// STEP 3.3 — try / catch / finally.
function readStatus(body) {
  try {
    return JSON.parse(body).status;
  } catch (error) {
    console.log('3.3 bad body:', error.name, '-', error.message);
    return 'unknown';
  } finally {
    console.log('3.3 finally runs either way');
  }
}
console.log('3.3 result:', readStatus(okBody));
console.log('3.3 result:', readStatus(brokenBody));

// STEP 3.4 — Throw your own error and keep the original as the cause.
function checkHealth(service, body) {
  try {
    return JSON.parse(body);
  } catch (error) {
    throw new Error(`health check failed for ${service}`, { cause: error });
  }
}
try {
  checkHealth('payments-api', brokenBody);
} catch (error) {
  console.log('3.4', error.message, '| cause:', error.cause.name);
}

// TRY 3.4 — uncomment: what happens when nobody catches the error?
// checkHealth('payments-api', brokenBody);
```

Output:

```
3.1 300 5xx true
3.2 ok ok object
3.2 {"service":"checkout-api","up":true}
3.3 finally runs either way
3.3 result: ok
3.3 bad body: SyntaxError - Expected double-quoted property name in JSON at position 15 (line 1 column 16)
3.3 finally runs either way
3.3 result: unknown
3.4 health check failed for payments-api | cause: SyntaxError
```

`TRY 3.4` crashes the process: Node prints `Error: health check failed for payments-api`, the stack, a `[cause]: SyntaxError: ...` block, and exits with code 1 (`echo $?` prints `1`).

> **In production:** a health check that crashes the whole checker on one bad body is worse than useless. Catch at the boundary, add the service name, keep the cause, and carry on with the other services.

---

## 4. The event loop

Node runs your JavaScript on **one thread**. I/O (files, sockets, timers) happens in the background; when it finishes, a callback is queued. The event loop picks what runs next:

1. All synchronous code, to the end.
2. All **microtasks**: promise callbacks (`.then`, the code after an `await`), `queueMicrotask`. The queue is drained completely.
3. Then **timers** and I/O callbacks, one at a time, each followed by any new microtasks.

| Code                             | Runs                                        |
| -------------------------------- | ------------------------------------------- |
| `console.log(...)`               | now (sync)                                  |
| `Promise.resolve().then(fn)`     | after the current sync code (microtask)     |
| `queueMicrotask(fn)`             | same queue, in order                        |
| `setTimeout(fn, 0)`              | after all microtasks; "0 ms" means "soon"   |
| code after `await` in an `async` | later, as a microtask; the caller continues |

A long synchronous task (a busy loop, a huge `JSON.parse`, `readFileSync` of a big log) blocks **everything**: timers, HTTP responses, health endpoints.

### Walkthrough step 4 code

```js
// Given: a pause between steps so each step's output stays together.
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

// STEP 4.1 — Synchronous code, then microtasks, then timers.
console.log('4.1 A sync start');
setTimeout(() => console.log('4.1 B timer 0ms'), 0);
Promise.resolve().then(() => console.log('4.1 C promise.then'));
queueMicrotask(() => console.log('4.1 D queueMicrotask'));
console.log('4.1 E sync end');
await settle();

// STEP 4.2 — await gives the turn back to the caller.
async function check(service) {
  console.log(`4.2 start ${service}`);
  await null;
  console.log(`4.2 end ${service}`);
}
check('checkout-api');
check('payments-api');
console.log('4.2 both calls returned');
await settle();

// STEP 4.3 — Busy code blocks every callback, timers included.
const started = Date.now();
setTimeout(() => {
  console.log(`4.3 timer asked for 10ms, ran after ${Date.now() - started}ms`);
}, 10);
while (Date.now() - started < 200) {
  // busy-wait: imagine parsing a 2 GB log file synchronously
}
console.log('4.3 loop finished');
await settle();
```

Output (the last number can be slightly above 200; it is never 10):

```
4.1 A sync start
4.1 E sync end
4.1 C promise.then
4.1 D queueMicrotask
4.1 B timer 0ms
4.2 start checkout-api
4.2 start payments-api
4.2 both calls returned
4.2 end checkout-api
4.2 end payments-api
4.3 loop finished
4.3 timer asked for 10ms, ran after 200ms
```

> **In production:** a Node service whose `/healthz` times out while the process is alive and the CPU is busy is the classic sign of a blocked event loop. Look for synchronous work on big inputs. Module 03 shows streams; Module 04 shows how to run many checks concurrently.

---

## 5. The lab: strict parsing

The lab applies sections 1 and 2 to a real log format. The pattern works in any language:

1. Check the **shape** first (exactly 7 fields).
2. Check each field's **text** against an anchored rule (`^\d{3}$`, `^\d+ms$`).
3. Only then **convert** with `Number`.
4. Return `null` (or count the line as rejected) instead of guessing.

---

## Common errors

| Symptom                                     | Cause                                       | Fix                                     |
| ------------------------------------------- | ------------------------------------------- | --------------------------------------- |
| `retries + 1` prints `'31'`                 | `retries` is still a string                 | convert once, at the boundary           |
| A configured `0` turns into the default     | `value \|\| default`                        | `value ?? default`                      |
| `NaN` in a counter                          | `counts[key] += 1` on a missing key         | `counts[key] = (counts[key] ?? 0) + 1`  |
| One target's change shows up in all targets | spread is shallow; a nested array is shared | build a new array, or `structuredClone` |
| `ERR_MODULE_NOT_FOUND` for `./lib/slo`      | ESM needs the file extension                | `./lib/slo.mjs`                         |
| Timer fires much later than asked           | synchronous work blocked the event loop     | break the work up, or stream it         |

---

## Recall questions

1. What are `Number('')`, `Number(' 42 ')` and `parseInt('42abc', 10)`? Which one would you use to validate a status code?
2. `const timeoutMs = Number(process.env.TIMEOUT_MS) || 5000`. What happens when `TIMEOUT_MS=0`? When it is unset?
3. After `const copy = { ...defaults }`, does `copy.tags.push('x')` change `defaults`? Why?
4. What does a closure give you that a global variable doesn't?
5. In what order do these print: `setTimeout(() => log('T'), 0)`, `Promise.resolve().then(() => log('P'))`, `log('S')`?
6. Your service's health endpoint stops responding but the process is still running at 100% CPU. What do you suspect?

<details>
<summary>Answers</summary>

1. `0`, `42` (Number trims whitespace), `42`. None of them on their own: check the text with `/^\d{3}$/` first, then use `Number`.
2. `TIMEOUT_MS=0` becomes 5000, because `0` is falsy. Unset: `Number(undefined)` is `NaN`, also falsy, so 5000. Parse strictly and use `??` so only a missing value takes the default.
3. Yes. Spread copies one level; `copy.tags` and `defaults.tags` are the same array.
4. Private state per instance: two trackers don't share data, and no other code can change it.
5. `S`, `P`, `T`: sync code, then microtasks, then timers.
6. Something synchronous is blocking the event loop (a busy loop, a huge `JSON.parse`, a sync file read).

</details>

## Further reading

- [MDN: Equality comparisons and sameness](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Equality_comparisons_and_sameness)
- [MDN: Nullish coalescing operator (`??`)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Nullish_coalescing)
- [MDN: Closures](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Closures)
- [MDN: JavaScript modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
- [MDN: Error `cause`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause)
- [Node.js: The Node.js event loop](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick)
- [Node.js: Don't block the event loop](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop)
