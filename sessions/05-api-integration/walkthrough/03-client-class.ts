/**
 * Module 05 · Code-along 3 — URLs, secrets and a client class
 *
 * Run it:    npm run lab -- 05 walk 3
 *            METRICS_TOKEN=abc123 npm run lab -- 05 walk 3
 * Check it:  npm run typecheck
 *
 * TRY lines are experiments: uncomment one, observe, then comment it out again.
 */

// STEP 3.1 — Build URLs with URL and URLSearchParams. They do the encoding for you.
// TODO: `const query = new URL('/api/v1/query', 'http://prometheus.local:9090')`.
//       query.searchParams.set('query',
//         'sum(rate(http_requests_total{service="checkout-api",status=~"5.."}[5m]))').
//       query.searchParams.set('time', '2026-12-16T09:00:00Z').
//       Log '3.1', query.href.
//       Then log '3.1 one path segment:', encodeURIComponent('eu/checkout api').

// STEP 3.2 — Secrets come from the environment. process.env values are string | undefined.
// TODO: `const token = process.env.METRICS_TOKEN`. Log '3.2 token set?', token !== undefined.
//       Never log the token itself.
//       Write `function redact(headers: Record<string, string>): Record<string, string>` that
//       copies the headers (Object.fromEntries / Object.entries) and replaces the value of
//       'authorization' (any case) with '[redacted]'.
//       Log '3.2', redact({ accept: 'application/json', authorization: 'Bearer abc123' }).

// TRY 3.2 — uncomment all four lines: can a maybe-missing env var be a string?
// function bearer(secret: string): string {
//   return `Bearer ${secret}`;
// }
// console.log(bearer(token));

// STEP 3.3 — A client class: base URL, token and fetch are injected, never hard-coded.
// TODO: `type MetricsOptions = { baseUrl: string; token?: string; fetch?: typeof fetch }`.
//       `class MetricsClient` with readonly #baseUrl, #token (string | undefined), #fetch.
//       The constructor copies them from options; #fetch defaults to the global fetch.
//       `async instantQuery(promql: string): Promise<unknown>`:
//         url = new URL('/api/v1/query', this.#baseUrl); url.searchParams.set('query', promql);
//         headers: { accept: 'application/json' } plus authorization: `Bearer ${token}` when set;
//         return (await this.#fetch(url, { headers })).json().

// STEP 3.4 — Inject a fake fetch that records what the client sent. Log the redacted headers only.
// TODO: `const sent: string[] = []`.
//       `const recordingFetch: typeof fetch = async (input, init) => { ... }` that turns
//       init?.headers into an object (Object.fromEntries(new Headers(init?.headers))), pushes
//       `${String(input)} ${JSON.stringify(redact(headers))}` into sent, and returns
//       Response.json({ status: 'success', data: { result: [] } }).
//       `const metrics = new MetricsClient({ baseUrl: 'http://prometheus.local:9090',
//         token: token ?? 'example-only', fetch: recordingFetch })`.
//       Log '3.4', await metrics.instantQuery('up{service="payments-api"}').
//       Log '3.4 sent:', sent.

// TRY 3.4 — a #private field cannot be read from outside the class. Which error?
// console.log(metrics.#token);

export {};
