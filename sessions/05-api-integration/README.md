# Module 05 · API and system integration

Day 2 · 09:00–10:30 · [Study notes](NOTES.md)

**Goal:** finish a typed client for the fleet status API that tells you exactly which layer of an HTTP call failed.

## By the end you can

- Call an API with `fetch` and explain why a 503 resolves instead of throwing
- Name the four layers of a failed call: transport, status, JSON syntax and shape
- Turn JSON from `unknown` into a typed value with hand-written decoders
- Build URLs with `URL` and `URLSearchParams`, and encode a path segment
- Read a token from the environment, send it as a bearer header, and never log it
- Page through an API with an async generator, POST a JSON body, and return failures as a result union

## 1 · Code along with the trainer

The `walkthrough/` files are starters. Each one has `STEP` comments that tell you what to type. Type the code with the trainer, save, and run the step. `TRY` lines are experiments: uncomment one, read the error, then comment it out again. No step needs the network or the mock server: every "server" is a fake `fetch`.

| Step | File                                                       | Run it                     | Topic                                                          |
| ---- | ---------------------------------------------------------- | -------------------------- | -------------------------------------------------------------- |
| 1    | [01-fetch-layers.ts](walkthrough/01-fetch-layers.ts)       | `npm run lab -- 05 walk 1` | Fake fetch; a 503 resolves; transport rejects; HTML isn't JSON |
| 2    | [02-decoders.ts](walkthrough/02-decoders.ts)               | `npm run lab -- 05 walk 2` | `unknown`, `isRecord`, literal unions, a composed decoder      |
| 3    | [03-client-class.ts](walkthrough/03-client-class.ts)       | `npm run lab -- 05 walk 3` | `URL`, `URLSearchParams`, env tokens, redaction, injection     |
| 4    | [04-paging-and-post.ts](walkthrough/04-paging-and-post.ts) | `npm run lab -- 05 walk 4` | Async generators, POST JSON, result unions with `never`        |

After each step run `npm run typecheck`. It should print nothing (that means green). If you fall behind, the code for every step is in [NOTES.md](NOTES.md).

## 2 · Lab (pairs, about 25 minutes)

Work in `src/status-client.ts`. The decoders in `src/decoders.ts` are done; read them, don't change them. One person drives, one navigates; swap halfway.

1. **TODO 1 — `#request`.** Send `accept: application/json`, `authorization: Bearer <token>` when a token is set, and `content-type: application/json` when there is a body. Pass `method` and `body` to fetch. Then give each layer its own answer: fetch rejects → `network` (with `String(error)` as the message); status not ok and not in `options.acceptStatus` → `http` with the status; `json()` rejects → `invalid-json`; decoder says no → `invalid-body`.
2. **TODO 2 — `health(name)`.** Encode the name as one path segment. A down service answers 503 _with_ a health body, so accept 200 and 503.
3. **TODO 3 — `allIncidents()`.** Start at page 1 and follow `next` until it is `null`. Build each URL with `new URL('/incidents', baseUrl)` and `searchParams`. Yield every incident. If a page fails, throw `new ApiError(result)`.
4. **TODO 4 — `openIncident(draft)`.** No token? Return `{ ok: false, error: 'no-token' }` without calling fetch. Otherwise POST the draft as JSON to `/incidents`.
5. Run the demo offline, then against the mock server, with and without `STATUS_TOKEN`.

## 3 · Run and check

```sh
npm run lab -- 05 demo                          # offline: a fake fetch over the mock's routes
STATUS_TOKEN=dev-token npm run lab -- 05 demo   # ... and open an incident
npm run lab -- 05 test                          # acceptance checks for this module
npm run typecheck                               # whole-repo type check
```

**You're done when:**

- `npm run lab -- 05 test` shows 16 passed
- the offline demo shows `health legacy-api    error: invalid-json`, `health billing-api   error: http 404` and `incidents: 5 total`
- with `STATUS_TOKEN=dev-token`, the last demo line is `new incident: INC-1006 open`
- `npm run typecheck` is silent

The tests and the default demo need no network. If you wrap the whole of `#request` in one `try`/`catch`, ask yourself which failures it would collapse into one answer.

## Local mock server

`npm run mock` starts the status API on `http://127.0.0.1:4020`. Stop it with Ctrl+C. Pass its address to the demo:

```sh
npm run mock                                                 # terminal 1
npm run lab -- 05 demo http://127.0.0.1:4020                 # terminal 2
STATUS_TOKEN=dev-token npm run lab -- 05 demo http://127.0.0.1:4020
```

| Route                             | Server sends                                                                            |
| --------------------------------- | --------------------------------------------------------------------------------------- |
| `GET /services`                   | `200` `{"services":[{"name":"checkout-api","tier":"critical"},...]}`                    |
| `GET /services/:name/health`      | `200` ok or degraded; `503` with a body for `payments-api`; `404` unknown               |
| `GET /services/legacy-api/health` | `200` with broken JSON: `{"status":"ok","version":`                                     |
| `GET /incidents?page=N`           | `200` `{"items":[...],"next":2}`; the last page has `"next":null`; bad page `400`       |
| `POST /incidents`                 | `201` the new incident; `401` without `Authorization: Bearer dev-token`; `400` bad body |

Port 4020 already in use (`EADDRINUSE`)? Start it on another port and use the same port in the URL:

```sh
MOCK_PORT=4027 npm run mock
npm run lab -- 05 demo http://127.0.0.1:4027
```

In PowerShell, set the variable first: `$env:MOCK_PORT=4027; npm run mock`. `MOCK_TOKEN` changes the accepted token the same way. Point the demo at a port where nothing listens and every line shows `error: network (TypeError: fetch failed)`.

## Stuck?

- Read the first failing `expect`: what result did it get, and what did it expect?
- Everything comes back as `network`? One `try` covers too much. Give `fetch` and `json()` their own `try`.
- `expected null to be 'application/json'`? The headers never reached fetch. Pass them in the second argument.
- `TS2454: Variable 'response' is used before being assigned`? Return from the `catch` around `fetch`.
- The 503 health test went red after TODO 1? `health()` must pass `{ acceptStatus: [200, 503] }`.
- Only two incidents? You never followed `next`. Loop while the page number is not `null`.
- The no-token test fails because fetch was called? Check the token before calling `#request`.

## Extra practice

Add a `timeoutMs` option to `ClientOptions` and pass `signal: AbortSignal.timeout(timeoutMs)` to every fetch. Which failure kind does a timeout become in your client? Should it get its own kind? Write down your answer; the next module needs it.
