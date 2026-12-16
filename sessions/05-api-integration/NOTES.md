# Module 05 study notes · API and system integration

[Module lab](README.md)

These notes follow the code-along in order. Each section has the idea, an example, and the code from the walkthrough so you can catch up or revise.

---

## 1. fetch: four layers, and only one rejects

```
 fetch(url) ──► 1 transport   rejects?            → network      (DNS, refused, reset, abort)
            ──► 2 status      response.ok?        → http 503     (resolves! you must look)
            ──► 3 JSON syntax response.json()?    → invalid-json (proxy HTML page, truncated body)
            ──► 4 shape       decoder(body)?      → invalid-body (valid JSON, wrong contract)
```

| Layer       | What went wrong                            | How you notice                    | Example                                  |
| ----------- | ------------------------------------------ | --------------------------------- | ---------------------------------------- |
| Transport   | No response arrived                        | `await fetch(...)` **rejects**    | `TypeError: fetch failed` (refused, DNS) |
| Status      | The server answered "no"                   | `response.ok === false`, `status` | `503` from a down service, `404`, `429`  |
| JSON syntax | The body is not JSON                       | `await response.json()` rejects   | `<html>502 Bad Gateway</html>`           |
| Shape       | Valid JSON, but not what the contract says | your decoder returns `false`      | `{"status":"fine"}`, `null`              |

`fetch` behaves like Python `requests` without `raise_for_status()`, and like `curl` without `--fail`: a 4xx or 5xx is a normal response.

**A 503 can carry useful information.** Health endpoints answer 503 so a load balancer takes the instance out of rotation, and send a body that says _why_: `{"status":"down","checks":{"db":"down"}}`. Read it before you decide.

**A body is read once.** Call `text()` or `json()`, not both. A second read fails at runtime with `TypeError: Body is unusable: Body has already been read`.

> **In production:** Node's `fetch` puts the real network reason on `error.cause` (for example `ECONNREFUSED` or `ENOTFOUND`). Log `error.cause` when a health sweep says "network": it tells you whether to page the network team or check DNS.

### Walkthrough step 1 code

```ts
/**
 * Module 05 · Code-along 1 — fetch: HTTP status vs body
 *
 * Run it:    npm run lab -- 05 walk 1
 * Check it:  npm run typecheck
 *
 * No network: every "server" is a fake fetch built with the standard Response class.
 */

const url = 'http://status.local/services/checkout-api/health';

// STEP 1.1 — fetch is just a function. A fake one has the same type: typeof fetch.
export const okFetch: typeof fetch = async () =>
  Response.json({
    status: 'ok',
    version: '1.4.2',
    checks: { db: 'ok', cache: 'ok' },
  });
const first = await okFetch(url);
console.log('1.1', first.status, first.ok, first.headers.get('content-type'));
console.log('1.1 body:', await first.json());

// STEP 1.2 — A 503 RESOLVES. Nothing throws. Look at status/ok yourself; the body still parses.
export const downFetch: typeof fetch = async () =>
  Response.json(
    { status: 'down', version: '3.2.0', checks: { db: 'down' } },
    { status: 503 },
  );
const down = await downFetch(url);
console.log('1.2', down.status, down.ok);
console.log('1.2 body:', await down.json());

// STEP 1.3 — Transport failure: fetch REJECTS only when no response arrived at all.
export const offlineFetch: typeof fetch = async () => {
  throw new TypeError('fetch failed');
};
try {
  await offlineFetch(url);
} catch (error) {
  console.log('1.3 rejected:', error instanceof TypeError, String(error));
}

// STEP 1.4 — A proxy error page is not JSON. Read the body once, as text, then decide.
export const gatewayFetch: typeof fetch = async () =>
  new Response('<html>502 Bad Gateway</html>', { status: 502 });
const gateway = await gatewayFetch(url);
const text = await gateway.text();
console.log('1.4', gateway.status, gateway.ok, text);
try {
  JSON.parse(text);
} catch (error) {
  console.log('1.4 parse:', error instanceof SyntaxError);
}

// TRY 1.4 — a body is a stream: it can be read only once. What happens at runtime?
// console.log(await gateway.json());
```

Output:

```
1.1 200 true application/json
1.1 body: { status: 'ok', version: '1.4.2', checks: { db: 'ok', cache: 'ok' } }
1.2 503 false
1.2 body: { status: 'down', version: '3.2.0', checks: { db: 'down' } }
1.3 rejected: true TypeError: fetch failed
1.4 502 false <html>502 Bad Gateway</html>
1.4 parse: true
```

---

## 2. JSON is unknown: hand-written decoders

`JSON.parse` and `response.json()` return `any`, which switches the checker off. Store the result as `unknown` instead. Then you must prove the shape before you use it.

| Building block                         | What it proves                                     |
| -------------------------------------- | -------------------------------------------------- |
| `typeof value === 'string'`            | a string                                           |
| `isRecord(value)`                      | a plain object (not `null`, not an array)          |
| `isHealthStatus(value)`                | one of `'ok' \| 'degraded' \| 'down'`              |
| `Array.isArray(x) && x.every(isThing)` | an array where every item is a `Thing`             |
| `isHealth(value)`                      | all of the above, composed into one type predicate |

A function with the return type `value is Health` is a **type predicate**. When it returns `true`, the checker treats the value as `Health` inside that branch.

### Walkthrough step 2 code

```ts
/**
 * Module 05 · Code-along 2 — JSON is unknown: hand-written decoders
 *
 * Run it:    npm run lab -- 05 walk 2
 * Check it:  npm run typecheck
 */

const raw =
  '{"status":"degraded","version":"2.0.1","checks":{"db":"ok","cache":"down"}}';

// STEP 2.1 — JSON.parse returns any. Store the result as unknown so the checker makes you prove it.
const parsed: unknown = JSON.parse(raw);
console.log('2.1', typeof parsed);

// TRY 2.1 — TS18046: 'parsed' is of type 'unknown'.
// console.log(parsed.status);

// STEP 2.2 — One reusable guard: "a plain object whose keys we may read".
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
console.log('2.2', isRecord(parsed), isRecord(null), isRecord(['ok']));

// STEP 2.3 — Decode a string into a literal union.
type HealthStatus = 'ok' | 'degraded' | 'down';
const healthStatuses: readonly string[] = ['ok', 'degraded', 'down'];
function isHealthStatus(value: unknown): value is HealthStatus {
  return typeof value === 'string' && healthStatuses.includes(value);
}
console.log(
  '2.3',
  isHealthStatus('down'),
  isHealthStatus('DOWN'),
  isHealthStatus(503),
);

// TRY 2.3 — TS2322: '"fine"' is not assignable to type 'HealthStatus'.
// const typo: HealthStatus = 'fine';

// STEP 2.4 — Compose small guards into a decoder for the whole body.
type Health = {
  status: HealthStatus;
  version: string;
  checks: Record<string, HealthStatus>;
};
function isHealth(value: unknown): value is Health {
  return (
    isRecord(value) &&
    isHealthStatus(value.status) &&
    typeof value.version === 'string' &&
    isRecord(value.checks) &&
    Object.values(value.checks).every(isHealthStatus)
  );
}

// STEP 2.5 — Use it at the boundary. Inside the if, body is Health.
const samples: unknown[] = [
  parsed,
  JSON.parse('{"status":"fine","version":"1.0.0","checks":{}}'),
  JSON.parse('{"status":"ok","version":142,"checks":{}}'),
  JSON.parse('null'),
];
for (const body of samples) {
  if (isHealth(body)) {
    const failing = Object.keys(body.checks).filter(
      (name) => body.checks[name] !== 'ok',
    );
    console.log('2.5', body.status, `v${body.version}`, 'failing:', failing);
  } else {
    console.log('2.5 rejected:', JSON.stringify(body));
  }
}

// TRY 2.5 — outside the guard the value is still unknown. Which error?
// console.log(samples[0].version);
```

Output:

```
2.1 object
2.2 true false false
2.3 true false false
2.5 degraded v2.0.1 failing: [ 'cache' ]
2.5 rejected: {"status":"fine","version":"1.0.0","checks":{}}
2.5 rejected: {"status":"ok","version":142,"checks":{}}
2.5 rejected: null
```

| TRY | Diagnostic                                                        |
| --- | ----------------------------------------------------------------- |
| 2.1 | `TS18046: 'parsed' is of type 'unknown'.`                         |
| 2.3 | `TS2322: Type '"fine"' is not assignable to type 'HealthStatus'.` |
| 2.5 | `TS2571: Object is of type 'unknown'.`                            |

The lab's decoders in `src/decoders.ts` use exactly this pattern.

> **In production:** a decoder at the boundary turns "the vendor changed `DOWN` to `down`" from a silent alert-routing bug into a clear `invalid-body` the first time it happens.

---

## 3. URLs, secrets and a client class

### URLs

| Need                    | Use                                       | Why                                   |
| ----------------------- | ----------------------------------------- | ------------------------------------- |
| base URL + path         | `new URL('/services', baseUrl)`           | handles slashes for you               |
| query parameters        | `url.searchParams.set('page', String(n))` | encodes `&`, `=`, spaces, `{`, quotes |
| a value inside the path | `encodeURIComponent(name)`                | `eu/checkout` must stay one segment   |

`URLSearchParams` is like `curl --data-urlencode` for every parameter, every time.

### Secrets

- `process.env.NAME` has type `string | undefined`. Decide what "missing" means: fail fast with a clear message.
- Send tokens as `authorization: Bearer <token>`.
- **Never log a secret.** Log whether it is set. Redact the `authorization` header before printing headers.

> **In production:** logs end up in your log platform, tickets and screenshots. Bash's `set -x` prints every expanded variable, tokens included. Treat a leaked token as an incident: rotate it.

### A client class

Inject what changes between environments and tests: the base URL (staging, prod, mock), the token (from the environment) and `fetch` (a fake in tests). `#private` fields are private at runtime, not just in the types.

### Walkthrough step 3 code

```ts
/**
 * Module 05 · Code-along 3 — URLs, secrets and a client class
 *
 * Run it:    npm run lab -- 05 walk 3
 *            METRICS_TOKEN=abc123 npm run lab -- 05 walk 3
 * Check it:  npm run typecheck
 */

// STEP 3.1 — Build URLs with URL and URLSearchParams. They do the encoding for you.
const query = new URL('/api/v1/query', 'http://prometheus.local:9090');
query.searchParams.set(
  'query',
  'sum(rate(http_requests_total{service="checkout-api",status=~"5.."}[5m]))',
);
query.searchParams.set('time', '2026-12-16T09:00:00Z');
console.log('3.1', query.href);
console.log('3.1 one path segment:', encodeURIComponent('eu/checkout api'));

// STEP 3.2 — Secrets come from the environment. process.env values are string | undefined.
const token = process.env.METRICS_TOKEN;
console.log('3.2 token set?', token !== undefined);

function redact(headers: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [
      name,
      name.toLowerCase() === 'authorization' ? '[redacted]' : value,
    ]),
  );
}
console.log(
  '3.2',
  redact({ accept: 'application/json', authorization: 'Bearer abc123' }),
);

// TRY 3.2 — TS2345: 'string | undefined' is not assignable to parameter of type 'string'.
// function bearer(secret: string): string {
//   return `Bearer ${secret}`;
// }
// console.log(bearer(token));

// STEP 3.3 — A client class: base URL, token and fetch are injected, never hard-coded.
type MetricsOptions = { baseUrl: string; token?: string; fetch?: typeof fetch };

class MetricsClient {
  readonly #baseUrl: string;
  readonly #token: string | undefined;
  readonly #fetch: typeof fetch;

  constructor(options: MetricsOptions) {
    this.#baseUrl = options.baseUrl;
    this.#token = options.token;
    this.#fetch = options.fetch ?? fetch;
  }

  async instantQuery(promql: string): Promise<unknown> {
    const url = new URL('/api/v1/query', this.#baseUrl);
    url.searchParams.set('query', promql);
    const headers: Record<string, string> = { accept: 'application/json' };
    if (this.#token !== undefined)
      headers.authorization = `Bearer ${this.#token}`;
    const response = await this.#fetch(url, { headers });
    return response.json();
  }
}

// STEP 3.4 — Inject a fake fetch that records what the client sent. Log the redacted headers only.
const sent: string[] = [];
const recordingFetch: typeof fetch = async (input, init) => {
  const headers = Object.fromEntries(new Headers(init?.headers));
  sent.push(`${String(input)} ${JSON.stringify(redact(headers))}`);
  return Response.json({ status: 'success', data: { result: [] } });
};
const metrics = new MetricsClient({
  baseUrl: 'http://prometheus.local:9090',
  token: token ?? 'example-only',
  fetch: recordingFetch,
});
console.log('3.4', await metrics.instantQuery('up{service="payments-api"}'));
console.log('3.4 sent:', sent);

// TRY 3.4 — a #private field cannot be read from outside the class. Which error?
// console.log(metrics.#token);
```

Output (without `METRICS_TOKEN`):

```
3.1 http://prometheus.local:9090/api/v1/query?query=sum%28rate%28http_requests_total%7Bservice%3D%22checkout-api%22%2Cstatus%3D%7E%225..%22%7D%5B5m%5D%29%29&time=2026-12-16T09%3A00%3A00Z
3.1 one path segment: eu%2Fcheckout%20api
3.2 token set? false
3.2 { accept: 'application/json', authorization: '[redacted]' }
3.4 { status: 'success', data: { result: [] } }
3.4 sent: [
  'http://prometheus.local:9090/api/v1/query?query=up%7Bservice%3D%22payments-api%22%7D {"accept":"application/json","authorization":"[redacted]"}'
]
```

With `METRICS_TOKEN=abc123` the third line is `3.2 token set? true`.

| TRY | Diagnostic                                                                                                        |
| --- | ----------------------------------------------------------------------------------------------------------------- |
| 3.2 | `TS2345: Argument of type 'string \| undefined' is not assignable to parameter of type 'string'.`                 |
| 3.4 | `TS18013: Property '#token' is not accessible outside class 'MetricsClient' because it has a private identifier.` |

---

## 4. Pagination, POST and result unions

### Async generators

An `async function*` can `await` and `yield`. It fetches a page, yields its items one by one, and fetches the next page only when the caller asks for more. The caller uses `for await`. If the caller `break`s, no more pages are fetched.

| Pagination style | The API sends                    | You stop when      |
| ---------------- | -------------------------------- | ------------------ |
| Page number      | `{"items":[...],"next":2}`       | `next` is `null`   |
| Cursor           | `{"alerts":[...],"cursor":"c2"}` | `cursor` is `null` |

### POST with a JSON body

Three things: `method: 'POST'`, a `content-type: application/json` header, and `body: JSON.stringify(value)`. Without `JSON.stringify` you send the text `[object Object]`.

### Result unions

Map each layer to its own variant. Callers branch with a `switch`; the `never` line makes the checker complain when someone adds a variant and forgets to handle it.

### Walkthrough step 4 code

```ts
/**
 * Module 05 · Code-along 4 — Pagination, POST and result unions
 *
 * Run it:    npm run lab -- 05 walk 4
 * Check it:  npm run typecheck
 */

type Alert = { id: string; service: string; firing: boolean };
type AlertPage = { alerts: Alert[]; cursor: string | null };

// A fake alert API with cursor pagination: no cursor -> first page; cursor null -> last page.
const pages: Record<string, AlertPage> = {
  first: {
    alerts: [
      { id: 'a1', service: 'checkout-api', firing: false },
      { id: 'a2', service: 'payments-api', firing: true },
    ],
    cursor: 'c2',
  },
  c2: {
    alerts: [
      { id: 'a3', service: 'inventory-api', firing: true },
      { id: 'a4', service: 'checkout-api', firing: false },
    ],
    cursor: 'c3',
  },
  c3: {
    alerts: [{ id: 'a5', service: 'payments-api', firing: false }],
    cursor: null,
  },
};
const requests: string[] = [];
const alertFetch: typeof fetch = async (input) => {
  const url = new URL(String(input));
  requests.push(url.search || '(no query)');
  const page = pages[url.searchParams.get('cursor') ?? 'first'];
  return page
    ? Response.json(page)
    : new Response('bad cursor', { status: 400 });
};

function isAlertPage(value: unknown): value is AlertPage {
  return (
    typeof value === 'object' &&
    value !== null &&
    'alerts' in value &&
    Array.isArray(value.alerts) &&
    'cursor' in value &&
    (value.cursor === null || typeof value.cursor === 'string')
  );
}

// STEP 4.1 — An async generator: fetch a page, yield its items, follow the cursor.
async function* allAlerts(fetcher: typeof fetch): AsyncGenerator<Alert> {
  let cursor: string | null = null;
  do {
    const url = new URL('http://alerts.local/api/alerts');
    if (cursor !== null) url.searchParams.set('cursor', cursor);
    const body: unknown = await (await fetcher(url)).json();
    if (!isAlertPage(body)) throw new Error(`bad page at cursor ${cursor}`);
    yield* body.alerts;
    cursor = body.cursor;
  } while (cursor !== null);
}

// STEP 4.2 — for await pulls items one by one. break stops the generator: no more pages.
for await (const alert of allAlerts(alertFetch)) {
  if (alert.firing) console.log('4.2 firing:', alert.id, alert.service);
}
console.log('4.2 requests:', requests);

requests.length = 0;
for await (const alert of allAlerts(alertFetch)) {
  if (alert.firing) {
    console.log('4.2 first firing:', alert.id);
    break;
  }
}
console.log('4.2 requests after break:', requests);

// STEP 4.3 — POST a JSON body: method, content-type header, JSON.stringify.
const silenceFetch: typeof fetch = async (_input, init) => {
  const draft: unknown = JSON.parse(String(init?.body));
  return Response.json(
    { id: 'sil-42', draft, method: init?.method },
    { status: 201 },
  );
};
const created = await silenceFetch('http://alerts.local/api/silences', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ matcher: 'service=inventory-api', minutes: 30 }),
});
console.log('4.3', created.status, await created.json());

// STEP 4.4 — Map every failure to a result union. Callers branch; nothing escapes as a throw.
type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: 'network' | 'invalid-json' }
  | { ok: false; error: 'http'; status: number };

async function getJson(
  fetcher: typeof fetch,
  url: string,
): Promise<Result<unknown>> {
  let response: Response;
  try {
    response = await fetcher(url);
  } catch {
    return { ok: false, error: 'network' };
  }
  if (!response.ok)
    return { ok: false, error: 'http', status: response.status };
  try {
    return { ok: true, value: await response.json() };
  } catch {
    return { ok: false, error: 'invalid-json' };
  }
}

function explain(result: Result<unknown>): string {
  if (result.ok) return `ok ${JSON.stringify(result.value)}`;
  switch (result.error) {
    case 'http':
      return `http ${result.status}${result.status === 429 ? ' (slow down)' : ''}`;
    case 'network':
      return 'network (no response at all)';
    case 'invalid-json':
      return 'invalid-json (proxy error page?)';
    default: {
      const unreachable: never = result;
      return unreachable;
    }
  }
}

const fakes: Record<string, typeof fetch> = {
  ok: async () => Response.json({ up: 1 }),
  limited: async () => new Response('', { status: 429 }),
  offline: async () => {
    throw new TypeError('fetch failed');
  },
  html: async () => new Response('<html>oops</html>'),
};
for (const [name, fetcher] of Object.entries(fakes)) {
  console.log(
    '4.4',
    name.padEnd(8),
    explain(await getJson(fetcher, 'http://x.local/')),
  );
}

// TRY 4.4 — add `| { ok: false; error: 'timeout' }` to Result. What does the never line say?
```

Output:

```
4.2 firing: a2 payments-api
4.2 firing: a3 inventory-api
4.2 requests: [ '(no query)', '?cursor=c2', '?cursor=c3' ]
4.2 first firing: a2
4.2 requests after break: [ '(no query)' ]
4.3 201 {
  id: 'sil-42',
  draft: { matcher: 'service=inventory-api', minutes: 30 },
  method: 'POST'
}
4.4 ok       ok {"up":1}
4.4 limited  http 429 (slow down)
4.4 offline  network (no response at all)
4.4 html     invalid-json (proxy error page?)
```

TRY 4.4 (add a `'timeout'` variant to `Result`): `TS2322: Type '{ ok: false; error: "timeout"; }' is not assignable to type 'never'.`

> **In production:** lazy paging matters with rate limits. "Find the first open sev1" should cost one request, not two hundred.

---

## 5. The lab's status API

The lab client talks to this API. The mock server in `src/server.ts` implements it; the tests use a fake fetch instead.

| Method and path              | Success                                | Failures                                       |
| ---------------------------- | -------------------------------------- | ---------------------------------------------- |
| `GET /services`              | `200` `{"services":[...]}`             |                                                |
| `GET /services/:name/health` | `200` ok/degraded, `503` down + body   | `404` unknown; `legacy-api` sends broken JSON  |
| `GET /incidents?page=N`      | `200` `{"items":[...],"next":N\|null}` | `400` bad page                                 |
| `POST /incidents`            | `201` the new incident                 | `401` no or wrong bearer token; `400` bad body |

The client's result type:

```ts
export type ApiFailure =
  | { ok: false; error: 'network'; message: string }
  | { ok: false; error: 'http'; status: number }
  | { ok: false; error: 'invalid-json' }
  | { ok: false; error: 'invalid-body' }
  | { ok: false; error: 'no-token' };

export type ApiResult<T> = { ok: true; value: T } | ApiFailure;
```

`allIncidents()` is a generator, so it can't return one result per page. When a page fails it throws an `ApiError` whose `failure` property holds the `ApiFailure`.

---

## Common errors

| You see                                                      | It means                               | Fix                                                 |
| ------------------------------------------------------------ | -------------------------------------- | --------------------------------------------------- |
| `TS18046: '…' is of type 'unknown'.`                         | You used JSON before decoding it       | Run a guard first                                   |
| `TS2454: Variable 'response' is used before being assigned.` | A `catch` that doesn't return          | Return a failure from the `catch`                   |
| `TS2345: … 'string \| undefined' … 'string'.`                | An env var may be missing              | Check for `undefined` and fail fast                 |
| `TypeError: fetch failed`                                    | Nothing answered (refused, DNS, reset) | Check `error.cause`; is the server up?              |
| `SyntaxError: Unexpected end of JSON input`                  | `json()` on an empty or truncated body | Check the status first; give `json()` its own `try` |
| `TypeError: Body is unusable: Body has already been read`    | Read the body twice                    | Read once: `text()` or `json()`                     |
| Body arrives as `[object Object]`                            | Forgot `JSON.stringify`                | Stringify the body                                  |
| `EADDRINUSE` starting the mock                               | The port is taken                      | `MOCK_PORT=4027 npm run mock`                       |

---

## Recall questions

1. `await fetch(url)` and the server answers 503. Does the `await` throw?
2. Name the four layers of a failed HTTP call. Which one does `fetch` report by rejecting?
3. Why write `const body: unknown = await response.json()` instead of letting it be `any`?
4. A health endpoint answers 503 with `{"status":"down",...}`. Is that a failed request?
5. Why `encodeURIComponent(name)` for a path segment, but `searchParams.set` for the query?
6. What type is `process.env.STATUS_TOKEN`, and what should a script log about it?
7. You `break` out of `for await` after the first item of an async generator over 50 pages. How many pages are fetched?
8. Why does a `switch` over a result union end with `const unreachable: never = result`?

<details>
<summary>Answers</summary>

1. No. It resolves with `response.ok === false` and `status === 503`. Only transport failures reject.
2. Transport, status, JSON syntax, shape. Only transport rejects.
3. `any` switches the checker off. `unknown` makes you decode the body before you use it.
4. No. It is a successful read of bad news, as long as the body decodes as a health report.
5. A path segment must not split on `/`; `encodeURIComponent` encodes the slash. `searchParams.set` encodes each query value for you, including `&` and `=`.
6. `string | undefined`. Log only whether it is set, never its value.
7. One. Generators are lazy: they fetch the next page only when the loop asks for more.
8. If someone adds a variant and forgets a `case`, that variant reaches the `never` line and the checker reports an error.

</details>

## Further reading

- [MDN: Using the Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch)
- [MDN: Response](https://developer.mozilla.org/en-US/docs/Web/API/Response)
- [MDN: URL](https://developer.mozilla.org/en-US/docs/Web/API/URL) and [URLSearchParams](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams)
- [MDN: async function\*](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function*)
- [Node.js: fetch](https://nodejs.org/docs/latest-v24.x/api/globals.html#fetch) and [process.env](https://nodejs.org/docs/latest-v24.x/api/process.html#processenv)
- [TypeScript Handbook: Narrowing (type predicates)](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#using-type-predicates)
