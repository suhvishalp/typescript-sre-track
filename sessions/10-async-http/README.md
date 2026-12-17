# Session 10 · Async TypeScript and HTTP

Day 3 · 10:45–12:15 · [Study notes](NOTES.md)

**Goal:** make the types tell the truth about asynchronous work. An `async` function returns a `Promise<T>`; `fetch` resolves for a 503 and gives you `any` for the body; the network can fail, time out or be cancelled. You'll put all of that into the types, so the compiler makes every caller deal with it.

## By the end you can

- Annotate `async` functions with `Promise<T>`, say what `await` unwraps, and use `Awaited<T>`
- Read the result types of `Promise.all` (a tuple) and `Promise.allSettled` (a union you narrow on `status`)
- Write a typed `fetch` call: a **request model** that builds the URL, a check of `response.ok`, the body read as `unknown`, and a **response contract** it is narrowed to
- Return **typed error results** (`Result<T, ApiFailure>`, a discriminated union on `kind`) instead of throwing
- Add **cancellation**: a deadline with `AbortSignal.timeout()`, a caller's signal combined with `AbortSignal.any()`, passed through every layer, and `TimeoutError` told apart from `AbortError`

## The case study

You are on call for `checkout-api`, `inventory-api` and `payments-api` (SLO 99.9%, p95 under 300 ms). Today's tool: a typed client for the fleet status API, the one your `opsctl` CLI will use on Day 3 afternoon to list and create incidents.

## 1 · Code along with the trainer

The `walkthrough/` files are starters. `STEP` comments say what to do; `TODO` comments hold the code to type. `TRY` lines are experiments: uncomment one, look at the error or the output, then comment it out again. No network is used: the fake `fetch` functions in [`walkthrough/helpers/fakes.ts`](walkthrough/helpers/fakes.ts) have the same type as the real one.

| Step | File                                                   | Run it                     | Topic                                                               |
| ---- | ------------------------------------------------------ | -------------------------- | ------------------------------------------------------------------- |
| 1    | [01-promise-types.ts](walkthrough/01-promise-types.ts) | `npm run lab -- 10 walk 1` | `Promise<T>`, `await`, `Awaited`, `Promise.all`, `allSettled`       |
| 2    | [02-typed-fetch.ts](walkthrough/02-typed-fetch.ts)     | `npm run lab -- 10 walk 2` | Request model → URL, `response.ok`, `json()` is `any`, `unknown`    |
| 3    | [03-typed-errors.ts](walkthrough/03-typed-errors.ts)   | `npm run lab -- 10 walk 3` | Throwing vs `Result<T, FetchFailure>`; narrowing on `kind`          |
| 4    | [04-cancellation.ts](walkthrough/04-cancellation.ts)   | `npm run lab -- 10 walk 4` | `AbortSignal.timeout`, `AbortController`, `AbortSignal.any`, layers |

After each step, run `npm run typecheck`. No output means no errors. If you fall behind, the finished code for every step is in [NOTES.md](NOTES.md).

## 2 · Lab 9: a typed client for the mocked REST API (pairs, 25 minutes)

You work in [`src/status-client.ts`](src/status-client.ts). Right now it is the naive client most of us write first: it trusts the network, trusts the status code and trusts the body. See for yourself:

```sh
npm run lab -- 10 demo --offline
```

It prints `limit 500 accepted?!` (the server said 400) and `created   undefined undefined at undefined` (the body was a list, not an incident, and `any` let it through). Your job is to make the client honest.

Given, don't change: [`src/models.ts`](src/models.ts) (response types, `Result<T, E>`), [`src/decode.ts`](src/decode.ts) (minimal decoders: type predicates over `unknown`), [`src/server.ts`](src/server.ts) (the mock API) and [`src/demo.ts`](src/demo.ts).

One person drives, one navigates. **Swap drivers after task 1.**

### Task 1 · Request models (TODO 1a–1d, about 7 minutes)

1. **`IncidentQuery`** (1a): replace the loose `Record` with an interface. All fields optional: `service` (`ServiceName`), `status` (`IncidentStatus`), `severity` (`Severity`), `limit` (`number`). Import the types from `./models.js`.
2. **`NewIncident`** (1b): the POST body. `service`, `title` and `severity` are required (same types as in `Incident`); `tags` is an optional `readonly string[]`. No `id`, `status` or timestamps: the server assigns them. `Pick<Incident, …>` saves typing.
3. **`toSearchParams`** (1c): one search param per field that isn't `undefined`, in the order `service`, `status`, `severity`, `limit`.
4. **`createIncident`** (1d): send a `POST` to `/incidents` with the incident as `body`.

Expected behaviour:

```ts
client.listIncidents({ service: 'payments-api', status: 'open', limit: 2 });
// → GET http://status.test/incidents?service=payments-api&status=open&limit=2
client.listIncidents({ team: 'sre' }); // compile error TS2353
client.listIncidents({ status: 'closed' }); // compile error TS2322
client.createIncident({
  id: 'INC-1',
  service: 'checkout-api',
  title: 'x',
  severity: 'minor',
}); // TS2353
```

**Checkpoint:** `npm run lab -- 10 test` shows `Tests  8 failed | 5 passed (13)`.

### Task 2 · Every failure becomes data (TODO 2, about 10 minutes)

In the private `send` method, replace the three naive lines at the bottom. `send` must **never throw and never reject**:

| What happened                                 | Return                                                            |
| --------------------------------------------- | ----------------------------------------------------------------- |
| `fetch` rejected (no response at all)         | `{ ok: false, error: toFailure(error, this.timeoutMs) }`          |
| A response, but `response.ok` is `false`      | `{ ok: false, error: { kind: 'http', status: response.status } }` |
| 2xx, but `response.json()` rejects (not JSON) | `{ ok: false, error: { kind: 'parse', message: '…' } }`           |
| 2xx JSON, but `decode(json)` is `false`       | `{ ok: false, error: { kind: 'parse', message: '…' } }`           |
| 2xx JSON that passes `decode`                 | `{ ok: true, value: json }`                                       |

Read the body into a variable typed `unknown`, never `any`. After `if (!decode(json)) return …`, TypeScript knows `json` is a `T`.

**Checkpoint:** `Tests  4 failed | 9 passed (13)`.

### Task 3 · Cancellation (TODO 3a and 3b, about 8 minutes)

1. **3b, in `send`:** create `AbortSignal.timeout(this.timeoutMs)`. If the caller passed `options.signal`, combine the two with `AbortSignal.any([...])`; otherwise use the deadline alone. Pass the result to `fetch` as `signal`.
2. **3a, `toFailure`:** check the error's name before falling back to `network`. `'TimeoutError'` → `{ kind: 'timeout', ms: timeoutMs }`; `'AbortError'` → `{ kind: 'aborted' }`. The parameter is `unknown`, so check `error instanceof Error` first.

**Done:** `Tests  13 passed (13)`.

### See it against a real HTTP server (optional)

```sh
npm run mock                      # terminal 1: mock fleet status API on http://127.0.0.1:4020
npm run lab -- 10 demo            # terminal 2
```

PowerShell, another port: `$env:MOCK_PORT='4027'; npm run mock` in terminal 1 and `$env:MOCK_PORT='4027'; npm run lab -- 10 demo` in terminal 2. No second terminal? `npm run lab -- 10 demo --offline` uses the same data without a socket.

Expected output once all tests pass:

```
mode: http://127.0.0.1:4020 · timeout 500 ms
status    checkout-api   ok (v1.4.2)
status    inventory-api  timed out after 500 ms
status    payments-api   HTTP 503
open      1 incident(s)
          INC-1005 critical payments-api   Health check returns 503
checkout  1 of 2: INC-1002 resolved
limit 500 HTTP 400
created   INC-1006 open at 2026-12-17T11:00:00.000Z
cancel    cancelled by the caller
```

(The mock keeps the incidents you create until you stop it, so a second run creates `INC-1007` and lists 2 open incidents.)

## 3 · Run and check

```sh
npm run lab -- 10 test       # acceptance checks for this session (from the repo root)
npm run typecheck            # whole-repo type check
npm run lint                 # lint
```

The tests never open a port: they give `StatusClient` a fake `fetch` that answers from a list of canned responses and records each request. One test type-checks a snippet of code that uses your client, to prove that wrong requests are rejected by the compiler.

**You're done when:**

- `npm run lab -- 10 test` shows 13 passed
- `npm run typecheck` and `npm run lint` are clean
- you can say, for each of the five failure kinds, what caused it and what the on-call engineer should do about it

## Stuck?

- `AssertionError: unknown query parameter: expected [] to include 2353`? `IncidentQuery` still accepts any key. It must be an `interface` (or object type) with exactly four optional fields.
- The URL has `severity=undefined` or the params are in a different order? Skip fields that are `undefined`, and follow the order in task 1.3.
- `promise rejected "TypeError: fetch failed" instead of resolving`? Something in `send` still throws. Which `await` isn't inside a `try`?
- A 503 comes back as `{ ok: true, … }`? `fetch` doesn't reject for HTTP errors. What does `response.ok` say?
- `Type 'unknown' is not assignable to type 'T'`? You return the body before checking it. What does `decode` prove when it returns `true`?
- `fake fetch: no signal was passed, so this call could never be cancelled`? `fetch` isn't getting a `signal` yet (task 3b).
- The timeout test gets `"kind": "network", "message": "The operation was aborted due to timeout"`? The signal works; now `toFailure` needs to look at the error's `name` (task 3a).
- `TS18046: 'error' is of type 'unknown'`? Narrow first: `error instanceof Error`.
- `npm run lab -- 10 demo` prints `network error (fetch failed)` three times? The mock isn't running. Start `npm run mock` in another terminal, or add `--offline`.

## Extra practice

1. **Retry, typed.** Write `withRetry<T>(call: () => Promise<ApiResult<T>>, attempts: number): Promise<ApiResult<T>>` that retries only on `network`, `timeout` and `http` status 502–504, never on `parse`, `aborted` or 4xx. Why is that decision easy to write with a `kind` union and awkward with thrown errors?
2. **Exhaustiveness.** `src/demo.ts` has `describeFailure` with a `never` check. Add `| { kind: 'rate-limited'; retryAfterSeconds: number }` to `ApiFailure`. What breaks, where, and what does the message say? Remove it again.
3. **Required signal.** Change `CallOptions` so `signal` is required. What does the compiler now force every caller to do? When would you want that?
4. **`Object.entries` and interfaces.** Rewrite `toSearchParams` as a loop over `Object.entries(query)`. Hover over the value: why is it `any`? What changes if `IncidentQuery` is a `type` alias instead of an `interface`?
5. **Parallel sweep.** Write `sweep(client, signal?)` that checks all three services with `Promise.all` and returns `Record<ServiceName, ApiResult<ServiceStatus>>`. Why is `Promise.all` safe here when it isn't with functions that reject?
