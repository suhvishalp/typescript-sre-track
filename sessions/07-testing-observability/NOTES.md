# Module 07 study notes · Testing and observability

[Module lab](README.md)

These notes follow the code-along in order. Each section has the idea, an example, and the code from the walkthrough so you can catch up or revise.

The thread through the whole module: **pass the outside world in as a parameter.** A function that takes its clock, its pager, its `fetch` and its log sink is easy to test _and_ easy to observe.

---

## 1. Vitest: arrange, act, assert

Vitest is the test runner in this repo. It plays the role of `pytest` in Python or `go test` in Go. A test is a function; `expect(...)` throws when the value is wrong.

**Vitest does not typecheck.** Like `tsx`, it strips the types and runs. Always run `npm run typecheck` as well.

| Tool              | What it does                                                     | Example                                                   |
| ----------------- | ---------------------------------------------------------------- | --------------------------------------------------------- |
| `test(name, fn)`  | One behaviour. Name it like a sentence.                          | `test('a 503 is a server error', ...)`                    |
| `describe`        | Groups tests under a heading                                     | `describe('alertIfDown', ...)`                            |
| `test.each(rows)` | Same test, many inputs. `%i`, `%s`, `%j` or `$field` in the name | `test.each([[200, '2xx']])('statusClass(%i) is %s', ...)` |
| `vi.fn(impl)`     | A fake function that records every call                          | `const page = vi.fn(async () => {})`                      |
| `afterEach(fn)`   | Runs after every test (clean-up)                                 | `afterEach(() => vi.useRealTimers())`                     |

| Matcher                       | Passes when                                 |
| ----------------------------- | ------------------------------------------- |
| `toBe(x)`                     | Same value (`Object.is`) — numbers, strings |
| `toEqual(x)`                  | Same structure, deep — objects and arrays   |
| `toMatchObject(x)`            | Has at least these fields                   |
| `toThrow(msg or RegExp)`      | The function throws a matching error        |
| `toHaveBeenCalledTimes(n)`    | A `vi.fn` was called `n` times              |
| `toHaveBeenCalledWith(...)`   | A `vi.fn` was called with these arguments   |
| `not.toHaveBeenCalled()`      | A `vi.fn` was never called                  |
| `await expect(p).rejects...`  | The promise rejects (with a matching error) |
| `await expect(p).resolves...` | The promise resolves (to a matching value)  |

### Walkthrough step 1 code

The given code under test:

```ts
export type StatusClass = '2xx' | '3xx' | '4xx' | '5xx' | 'other';

export function statusClass(status: number): StatusClass {
  if (status >= 200 && status < 300) return '2xx';
  if (status >= 300 && status < 400) return '3xx';
  if (status >= 400 && status < 500) return '4xx';
  if (status >= 500 && status < 600) return '5xx';
  return 'other';
}

export interface Pager {
  page(service: string, message: string): Promise<void>;
}

export async function alertIfDown(
  service: string,
  healthy: boolean,
  pager: Pager,
): Promise<boolean> {
  if (healthy) return false;
  await pager.page(service, `${service} failed its health check`);
  return true;
}

export async function fetchHealth(
  url: string,
  fetcher: typeof fetch,
): Promise<string> {
  const response = await fetcher(url);
  if (!response.ok)
    throw new Error(`health check failed: HTTP ${response.status}`);
  const body: unknown = await response.json();
  if (
    typeof body === 'object' &&
    body !== null &&
    'status' in body &&
    typeof body.status === 'string'
  ) {
    return body.status;
  }
  throw new Error('health check failed: no status field');
}
```

The tests you type:

```ts
// STEP 1.1 — Arrange, act, assert. One behaviour per test, named like a sentence.
test('a 503 is a server error', () => {
  // Arrange
  const status = 503;
  // Act
  const result = statusClass(status);
  // Assert
  expect(result).toBe('5xx');
});

// TRY 1.1 — TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.
// statusClass('503');

// STEP 1.2 — test.each: one table, many cases. Boundaries are where bugs live.
test.each([
  [199, 'other'],
  [200, '2xx'],
  [301, '3xx'],
  [404, '4xx'],
  [429, '4xx'],
  [599, '5xx'],
  [600, 'other'],
])('statusClass(%i) is %s', (status, expected) => {
  expect(statusClass(status)).toBe(expected);
});

// STEP 1.3 — vi.fn: a fake pager that records every call. No real page at 3 a.m.
describe('alertIfDown', () => {
  test('pages once when the service is down', async () => {
    const page = vi.fn(async () => {});
    const sent = await alertIfDown('payments-api', false, { page });
    expect(sent).toBe(true);
    expect(page).toHaveBeenCalledTimes(1);
    expect(page).toHaveBeenCalledWith(
      'payments-api',
      'payments-api failed its health check',
    );
  });

  test('stays quiet when the service is healthy', async () => {
    const page = vi.fn(async () => {});
    expect(await alertIfDown('payments-api', true, { page })).toBe(false);
    expect(page).not.toHaveBeenCalled();
  });
});

// STEP 1.4 — Async failures: await expect(...).rejects / .resolves.
describe('fetchHealth', () => {
  test('a 503 rejects with the status in the message', async () => {
    const fetcher = vi.fn(async () => new Response('busy', { status: 503 }));
    await expect(
      fetchHealth('http://checkout-api/healthz', fetcher),
    ).rejects.toThrow('HTTP 503');
    expect(fetcher).toHaveBeenCalledWith('http://checkout-api/healthz');
  });

  test('a healthy body resolves to its status', async () => {
    const fetcher = async () =>
      Response.json({
        status: 'ok',
        version: '1.4.2',
        checks: { db: 'ok', cache: 'ok' },
      });
    await expect(
      fetchHealth('http://checkout-api/healthz', fetcher),
    ).resolves.toBe('ok');
  });
});

// TRY 1.4 — in the 503 test, delete the `await` before expect(...) AND change 'HTTP 503' to
//           'HTTP 500'. Run it and read the warning above the failure. Then put both back.
```

**Always `await` an async assertion.** Without `await`, the test function can finish before the assertion runs. Vitest 4 warns (`Promise returned by ... was not awaited`) and waits for it at the end of the test, but says the next major version will fail instead. Other runners let the test pass silently.

> **In production:** a test for an alerting function should check both sides — it pages when it should, and it stays quiet when it shouldn't. An alert that fires on every run trains people to ignore it.

---

## 2. Time-based code

Heartbeats, TTLs, timeouts and cooldowns all depend on time. Tests must never sleep.

| Approach                 | How                                              | Use it when                          |
| ------------------------ | ------------------------------------------------ | ------------------------------------ |
| Injected clock           | The function takes `now: () => number`           | You are writing the code             |
| `vi.useFakeTimers()`     | Replaces `setTimeout`, `setInterval`, `Date`     | You can't change the code under test |
| `vi.advanceTimersByTime` | Moves the fake clock forward and runs due timers | With fake timers                     |
| `vi.setSystemTime(date)` | Sets what `Date.now()` and `new Date()` return   | With fake timers                     |
| `vi.useRealTimers()`     | Puts the real timers back                        | Always, in `afterEach`               |

### Walkthrough step 2 code

```ts
// Given: a heartbeat watchdog. If no beat arrives for `staleAfterMs`, it calls onStale once.
export function createWatchdog(staleAfterMs: number, onStale: () => void) {
  let timer = setTimeout(onStale, staleAfterMs);
  return {
    beat(): void {
      clearTimeout(timer);
      timer = setTimeout(onStale, staleAfterMs);
    },
    stop(): void {
      clearTimeout(timer);
    },
  };
}

// Given: a token cache that reads the time through an injected clock.
export function createTokenCache(ttlMs: number, now: () => number = Date.now) {
  let token: { value: string; expiresAt: number } | undefined;
  return {
    set(value: string): void {
      token = { value, expiresAt: now() + ttlMs };
    },
    get(): string | undefined {
      return token && now() < token.expiresAt ? token.value : undefined;
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

// STEP 2.0 — Given: stop() before the deadline means no alert.
test('given: a stopped watchdog never fires', () => {
  vi.useFakeTimers();
  const onStale = vi.fn();
  const dog = createWatchdog(30_000, onStale);
  dog.stop();
  vi.advanceTimersByTime(60_000);
  expect(onStale).not.toHaveBeenCalled();
});

// STEP 2.1 — vi.useFakeTimers: 30 seconds pass in 0 ms of real time.
test('fires after 30 s without a heartbeat', () => {
  vi.useFakeTimers();
  const onStale = vi.fn();
  createWatchdog(30_000, onStale);
  vi.advanceTimersByTime(29_999);
  expect(onStale).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(onStale).toHaveBeenCalledTimes(1);
});

// STEP 2.2 — Each beat pushes the deadline out again.
test('a heartbeat resets the deadline', () => {
  vi.useFakeTimers();
  const onStale = vi.fn();
  const dog = createWatchdog(30_000, onStale);
  vi.advanceTimersByTime(20_000);
  dog.beat();
  vi.advanceTimersByTime(20_000);
  expect(onStale).not.toHaveBeenCalled();
  vi.advanceTimersByTime(10_000);
  expect(onStale).toHaveBeenCalledTimes(1);
});

// STEP 2.3 — vi.setSystemTime pins Date.now() too.
test('Date.now follows the fake clock', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-16T09:00:00.000Z'));
  const cache = createTokenCache(60_000);
  cache.set('tok-abc');
  vi.advanceTimersByTime(59_999);
  expect(cache.get()).toBe('tok-abc');
  vi.advanceTimersByTime(1);
  expect(cache.get()).toBeUndefined();
});

// STEP 2.4 — Even simpler: inject the clock. No fake timers, no global state.
test('an injected clock makes expiry a plain number', () => {
  let nowMs = 1_000;
  const cache = createTokenCache(60_000, () => nowMs);
  cache.set('tok-abc');
  nowMs += 60_000;
  expect(cache.get()).toBeUndefined();
});

// TRY 2.1 — remove vi.useFakeTimers() from the 2.1 test and run it. Why does it fail at once
//          instead of waiting 30 seconds?
```

If you call `vi.advanceTimersByTime` without `vi.useFakeTimers()`, Vitest stops the test:

```
Error: A function to advance timers was called but the timers APIs are not mocked. Call `vi.useFakeTimers()` in the test file first.
```

---

## 3. Structured JSON logs

One JSON object per line. Each field can be filtered: `jq 'select(.level == "error" and .requestId == "req-7f3a")'`.

| Rule                       | Why                                                                          |
| -------------------------- | ---------------------------------------------------------------------------- |
| One JSON object per line   | Log shippers and `jq` read line by line                                      |
| `time`, `level`, `msg`     | Every line needs when, how bad and what                                      |
| Levels as numbers          | `debug 10 < info 20 < warn 30 < error 40`; drop anything below the threshold |
| Child loggers              | Context like `requestId` and `service` appears on every line automatically   |
| Redact by key, recursively | Tokens and passwords must never reach the log store                          |
| Inject the sink and clock  | Tests collect lines in an array and pin the timestamp                        |

| Level   | Use it for                                                 |
| ------- | ---------------------------------------------------------- |
| `debug` | Detail you only want while chasing a bug                   |
| `info`  | Normal events: started, request handled, job finished      |
| `warn`  | Something is wrong but handled: a retry, a slow dependency |
| `error` | A request or job failed                                    |

### Walkthrough step 3 code

```ts
export type Level = 'debug' | 'info' | 'warn' | 'error';
export type Fields = Record<string, unknown>;

export interface Logger {
  debug(message: string, fields?: Fields): void;
  info(message: string, fields?: Fields): void;
  warn(message: string, fields?: Fields): void;
  error(message: string, fields?: Fields): void;
  child(fields: Fields): Logger;
}

export interface LoggerOptions {
  level: Level;
  sink?: (line: string) => void;
  clock?: () => Date;
  base?: Fields;
}

// Given: a fixed clock so every run prints the same timestamps.
const fixedClock = () => new Date('2026-12-16T09:00:00.000Z');

// STEP 3.1 — A plain string vs one JSON object per line.
console.log('3.1 text :', 'payment failed for req-7f3a after 2 retries');
console.log(
  '3.1 json :',
  JSON.stringify({
    level: 'error',
    msg: 'payment failed',
    requestId: 'req-7f3a',
    retries: 2,
  }),
);

// STEP 3.2 — Levels: a number per level, drop anything below the threshold.
const LEVELS: Record<Level, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

// STEP 3.4 — Redaction: never write secrets, however deep they are.
const SECRET_KEY = /^(authorization|password|token|secret|api[-_]?key)$/i;

export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [
        key,
        SECRET_KEY.test(key) ? '[REDACTED]' : redact(inner),
      ]),
    );
  }
  return value;
}

export function createLogger(options: LoggerOptions): Logger {
  const {
    level,
    sink = (line: string) => console.log(line),
    clock = () => new Date(),
    base = {},
  } = options;
  const write = (at: Level, message: string, fields: Fields = {}): void => {
    if (LEVELS[at] < LEVELS[level]) return;
    const record = {
      time: clock().toISOString(),
      level: at,
      msg: message,
      ...base,
      ...fields,
    };
    sink(JSON.stringify(redact(record)));
  };
  return {
    debug: (message, fields) => write('debug', message, fields),
    info: (message, fields) => write('info', message, fields),
    warn: (message, fields) => write('warn', message, fields),
    error: (message, fields) => write('error', message, fields),
    // STEP 3.3 — child(): same settings, extra context on every line.
    child: (fields) =>
      createLogger({ level, sink, clock, base: { ...base, ...fields } }),
  };
}

const log = createLogger({
  level: 'info',
  clock: fixedClock,
  base: { service: 'checkout-api' },
});
log.debug('cache miss', { key: 'cart:42' });
log.info('server started', { port: 8080 });
log.warn('slow dependency', { dependency: 'payments-api', durationMs: 812 });

// TRY 3.2 — TS2322: Type '"verbose"' is not assignable to type 'Level'.
// createLogger({ level: 'verbose' });

// STEP 3.3 — Child loggers carry the request id so you can grep one request end to end.
const requestLog = log.child({ requestId: 'req-7f3a', path: '/checkout' });
requestLog.info('request received');
requestLog.error('payment failed', { status: 502, attempt: 2 });

// STEP 3.4 — Redaction in action.
requestLog.info('calling payments-api', {
  headers: { Authorization: 'Bearer s3cr3t-token', 'x-request-id': 'req-7f3a' },
  body: { amountCents: 3750, card: { token: 'tok_visa_4242' } },
});
```

Output (the `debug` line is dropped because the level is `info`):

```
3.1 text : payment failed for req-7f3a after 2 retries
3.1 json : {"level":"error","msg":"payment failed","requestId":"req-7f3a","retries":2}
{"time":"2026-12-16T09:00:00.000Z","level":"info","msg":"server started","service":"checkout-api","port":8080}
{"time":"2026-12-16T09:00:00.000Z","level":"warn","msg":"slow dependency","service":"checkout-api","dependency":"payments-api","durationMs":812}
{"time":"2026-12-16T09:00:00.000Z","level":"info","msg":"request received","service":"checkout-api","requestId":"req-7f3a","path":"/checkout"}
{"time":"2026-12-16T09:00:00.000Z","level":"error","msg":"payment failed","service":"checkout-api","requestId":"req-7f3a","path":"/checkout","status":502,"attempt":2}
{"time":"2026-12-16T09:00:00.000Z","level":"info","msg":"calling payments-api","service":"checkout-api","requestId":"req-7f3a","path":"/checkout","headers":{"Authorization":"[REDACTED]","x-request-id":"req-7f3a"},"body":{"amountCents":3750,"card":{"token":"[REDACTED]"}}}
```

`TRY 3.2`: `createLogger({ level: 'verbose' })` gives `TS2322: Type '"verbose"' is not assignable to type 'Level'.`

> **In production:** use a library such as pino; its API looks like this one. Write logs to stdout and let the platform ship them. Never log a whole request or response object without redaction: headers carry tokens.

---

## 4. Metrics and health endpoints

| Type      | Behaviour                                          | Examples                                         | You usually query |
| --------- | -------------------------------------------------- | ------------------------------------------------ | ----------------- |
| Counter   | Only goes up (resets to 0 on restart)              | `http_requests_total`, `errors_total`            | Rate over time    |
| Gauge     | Goes up and down                                   | `inflight_checks`, `queue_depth`, `memory_bytes` | Current value     |
| Histogram | Counts observations per bucket, plus sum and count | `http_request_duration_ms`                       | Percentiles, SLOs |

### The Prometheus text format

```
# HELP http_requests_total HTTP requests by service and status code.
# TYPE http_requests_total counter
http_requests_total{code="200",service="checkout-api"} 9
# HELP http_request_duration_ms Request duration in milliseconds.
# TYPE http_request_duration_ms histogram
http_request_duration_ms_bucket{le="100"} 26
http_request_duration_ms_bucket{le="300"} 58
http_request_duration_ms_bucket{le="+Inf"} 60
http_request_duration_ms_sum 7538
http_request_duration_ms_count 60
```

| Rule                                                                          |
| ----------------------------------------------------------------------------- |
| `# HELP` then `# TYPE` once per metric, before its samples                    |
| Metric names: letters, digits, `_` and `:`; not starting with a digit         |
| Labels in braces: `{name="value",...}`; escape `\`, `"` and newline in values |
| Histogram buckets are **cumulative**: `le` means "less than or equal"         |
| The `le="+Inf"` bucket counts everything, so it equals `_count`               |
| Every line ends with a newline, including the last one                        |

Prometheus convention is to measure durations in **seconds** (`_seconds`). This module uses milliseconds so that sums stay exact integers in tests.

### Liveness vs readiness

| Endpoint   | Question it answers              | Fail it when                                | What Kubernetes does on failure |
| ---------- | -------------------------------- | ------------------------------------------- | ------------------------------- |
| `/healthz` | Is this process alive?           | Only when a restart would help (deadlock)   | Restarts the container          |
| `/readyz`  | Should this pod get traffic now? | A dependency you can't work without is down | Removes it from the Service     |

Failing liveness because the database is down makes every pod restart at once and turns a database problem into a full outage.

### Walkthrough step 4 code

```ts
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

// STEP 4.1 — A counter only goes up; a gauge goes up and down.
const checksTotal = new Map<string, number>();
let inflightChecks = 0;

function recordCheck(service: string): void {
  checksTotal.set(service, (checksTotal.get(service) ?? 0) + 1);
}

inflightChecks += 2;
recordCheck('checkout-api');
recordCheck('checkout-api');
recordCheck('payments-api');
inflightChecks -= 1;

// STEP 4.2 — The Prometheus text format: HELP, TYPE, then one sample per line.
function renderMetrics(): string {
  const lines = [
    '# HELP checks_total Health checks run, by service.',
    '# TYPE checks_total counter',
    ...[...checksTotal].map(
      ([service, n]) => `checks_total{service="${service}"} ${n}`,
    ),
    '# HELP inflight_checks Health checks running right now.',
    '# TYPE inflight_checks gauge',
    `inflight_checks ${inflightChecks}`,
  ];
  return lines.join('\n') + '\n';
}
console.log(renderMetrics());

// STEP 4.3 — /healthz: "is this process alive?"  /readyz: "should I get traffic?"
type DependencyState = 'ok' | 'degraded' | 'down';
const dependencies: Record<string, DependencyState> = {
  db: 'ok',
  cache: 'down',
};

function readiness(): { code: number; body: object } {
  const ready = Object.values(dependencies).every((state) => state !== 'down');
  return {
    code: ready ? 200 : 503,
    body: {
      status: ready ? 'ok' : 'down',
      version: '1.4.2',
      checks: dependencies,
    },
  };
}

// STEP 4.4 — Serve all three on port 0, call each route once, then close.
const server = createServer((req, res) => {
  if (req.url === '/healthz') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok' }));
  } else if (req.url === '/readyz') {
    const { code, body } = readiness();
    res.writeHead(code, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  } else if (req.url === '/metrics') {
    res.writeHead(200, { 'content-type': 'text/plain; version=0.0.4' });
    res.end(renderMetrics());
  } else {
    res.writeHead(404).end();
  }
});

server.listen(Number(process.env.PORT ?? 0), '127.0.0.1', async () => {
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;
  console.log(`4.4 listening on ${base} (port 0 = the OS picks a free port)`);
  for (const path of ['/healthz', '/readyz', '/metrics']) {
    const response = await fetch(base + path);
    const text = await response.text();
    console.log(`4.4 GET ${path} -> ${response.status} ${text.split('\n')[0]}`);
  }
  server.close(() => console.log('4.4 server closed'));
});

// TRY 4.3 — set cache to 'degraded' instead of 'down'. Should a degraded cache take the pod out of rotation?
```

Output (the port is different every run):

```
# HELP checks_total Health checks run, by service.
# TYPE checks_total counter
checks_total{service="checkout-api"} 2
checks_total{service="payments-api"} 1
# HELP inflight_checks Health checks running right now.
# TYPE inflight_checks gauge
inflight_checks 1

4.4 listening on http://127.0.0.1:52653 (port 0 = the OS picks a free port)
4.4 GET /healthz -> 200 {"status":"ok"}
4.4 GET /readyz -> 503 {"status":"down","version":"1.4.2","checks":{"db":"ok","cache":"down"}}
4.4 GET /metrics -> 200 # HELP checks_total Health checks run, by service.
4.4 server closed
```

> **In production:** bind port 0 in tests and scripts so nothing fights over a fixed port. Keep `/healthz` cheap: no database calls. Use a library such as prom-client for real services; the text it serves is the same format.

---

## 5. From log lines to numbers

| Measure          | Formula                         | Note                                        |
| ---------------- | ------------------------------- | ------------------------------------------- |
| Error rate       | 5xx responses / all responses   | 4xx are the client's problem                |
| Availability     | 1 − error rate                  | 99.9% allows 1 error in 1000                |
| Average latency  | sum / count                     | Hides the slow tail. Don't use it for SLOs. |
| Nearest-rank pXX | `sorted[ceil(p × n / 100) − 1]` | Always a real observed value                |

**Multiply before you divide.** `(99.9 / 100) * 1000` is `999.0000000000001` in floating point, and `Math.ceil` turns it into 1000. `(99.9 * 1000) / 100` is exactly 999.

**Numeric sort needs a compare function.** `[2, 1840, 9].sort()` sorts as strings: `[1840, 2, 9]`. Use `.sort((a, b) => a - b)`. Python's `sorted` and Go's `sort.Ints` don't have this trap.

### Walkthrough step 5 code

```ts
// STEP 5.1 — Pull out the two numbers we need: status and duration.
const samples = lines.map((line) => {
  const fields = line.split(' ');
  return {
    status: Number(fields[4]),
    ms: Number(fields[5]?.replace('ms', '')),
  };
});
console.log('5.1', samples.slice(0, 3));

// STEP 5.2 — Error rate counts 5xx only. A 404 is the caller's mistake, not our outage.
const errors = samples.filter((s) => s.status >= 500).length;
console.log(
  '5.2 error rate',
  errors / samples.length,
  `(${errors} of ${samples.length})`,
);

// STEP 5.3 — The average hides the tail. Look at the sorted durations.
const sorted = samples.map((s) => s.ms).sort((a, b) => a - b);
const average = sorted.reduce((sum, ms) => sum + ms, 0) / sorted.length;
console.log('5.3 sorted ', sorted.join(' '));
console.log('5.3 average', average, 'max', sorted.at(-1));

// TRY 5.3 — replace (a, b) => a - b with nothing: [...].sort(). Why is 1840 now in the middle?

// STEP 5.4 — Nearest rank: the value at position ceil(p × n / 100), counting from 1.
function nearestRank(values: readonly number[], p: number): number | undefined {
  const rank = Math.ceil((p * values.length) / 100);
  return values[rank - 1];
}
console.log(
  '5.4 p50',
  nearestRank(sorted, 50),
  'p90',
  nearestRank(sorted, 90),
  'p99',
  nearestRank(sorted, 99),
);
```

Output:

```
5.1 [
  { status: 200, ms: 41 },
  { status: 200, ms: 38 },
  { status: 200, ms: 64 }
]
5.2 error rate 0.1 (1 of 10)
5.3 sorted  2 9 38 41 43 45 47 52 64 1840
5.3 average 218.1 max 1840
5.4 p50 43 p90 64 p99 1840
```

> **In production:** SLOs are measured over long windows (often 28 days). With 20 requests, a single 5xx breaks 99.9%. Alert on how fast you burn the error budget, not on single requests.

---

## Common errors

| Message or symptom                                                           | Cause                                    | Fix                                            |
| ---------------------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------------- |
| `Promise returned by ... was not awaited`                                    | `expect(p).rejects` without `await`      | `await expect(p).rejects...`                   |
| `A function to advance timers was called but the timers APIs are not mocked` | Forgot `vi.useFakeTimers()`              | Call it at the start of the test               |
| A later test is slow or times out after a fake-timer test                    | Fake timers left on                      | `afterEach(() => vi.useRealTimers())`          |
| `TS2532: Object is possibly 'undefined'` on `counts[i]++`                    | `noUncheckedIndexedAccess`               | `counts[i] = (counts[i] ?? 0) + 1`             |
| Durations sorted as `1840 2 38 ...`                                          | `sort()` without a compare function      | `.sort((a, b) => a - b)`                       |
| Prometheus rejects the scrape                                                | Missing newline, unescaped `"`, bad name | Follow the format rules above; test exact text |

---

## Recall questions

1. Vitest is green. Does that prove the types are correct?
2. Why should `retry`, a watchdog or a token cache take `sleep` or `now` as a parameter?
3. What can go wrong with `expect(fetchHealth(url, f)).rejects.toThrow('503')` (no `await`)?
4. Why does a log line carry `requestId`, and how does a child logger help?
5. A counter, a gauge or a histogram: which for (a) requests served, (b) jobs in the queue, (c) request duration?
6. The cache is down. Which endpoint fails, `/healthz` or `/readyz`? What happens if you pick the other?
7. A histogram has buckets 100, 300, 1000 and observations 40, 100, 250, 5000. What is each bucket's count, and `_count`?
8. Twenty durations. Which position (1-based) is the nearest-rank p95?
9. Is a 429 an availability error for the service that returned it?

<details>
<summary>Answers</summary>

1. No. Vitest strips types without checking. Run `npm run typecheck` too.
2. So tests are fast and deterministic: no real waiting, the same result every run.
3. The test can finish before the assertion runs. Vitest 4 warns and waits at the end of the test; other runners may pass the test even if the assertion fails.
4. To find every line for one request across services. A child logger adds the field to every line, so nobody has to remember it.
5. (a) counter, (b) gauge, (c) histogram.
6. `/readyz`. Failing `/healthz` makes Kubernetes restart the pods, which doesn't fix the cache and can take every pod down at once.
7. `le="100"` 2, `le="300"` 3, `le="1000"` 3, `le="+Inf"` 4, `_count` 4. Buckets are cumulative and 100 counts in `le="100"`.
8. `ceil(95 × 20 / 100)` = 19.
9. No. It is a 4xx: the service chose to refuse. Only 5xx count against availability.

</details>

## Further reading

- [Vitest: API reference (test, describe, each)](https://vitest.dev/api/)
- [Vitest: Mocking and `vi`](https://vitest.dev/api/vi.html)
- [Vitest: Mocking guide (includes timers)](https://vitest.dev/guide/mocking)
- [Prometheus: Exposition formats](https://prometheus.io/docs/instrumenting/exposition_formats/)
- [Prometheus: Metric types](https://prometheus.io/docs/concepts/metric_types/)
- [Prometheus: Histograms and summaries](https://prometheus.io/docs/practices/histograms/)
- [Kubernetes: Liveness, readiness and startup probes](https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/)
- [Node.js: `node:http`](https://nodejs.org/api/http.html)
- [MDN: `Array.prototype.sort()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort)
