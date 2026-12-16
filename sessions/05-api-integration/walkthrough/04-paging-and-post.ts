/**
 * Module 05 · Code-along 4 — Pagination, POST and result unions
 *
 * Run it:    npm run lab -- 05 walk 4
 * Check it:  npm run typecheck
 *
 * TRY lines are experiments: change or uncomment, observe, then undo.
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

// Four fake servers for STEP 4.4.
const fakes: Record<string, typeof fetch> = {
  ok: async () => Response.json({ up: 1 }),
  limited: async () => new Response('', { status: 429 }),
  offline: async () => {
    throw new TypeError('fetch failed');
  },
  html: async () => new Response('<html>oops</html>'),
};

// STEP 4.1 — An async generator: fetch a page, yield its items, follow the cursor.
// TODO: `async function* allAlerts(fetcher: typeof fetch): AsyncGenerator<Alert>`.
//       `let cursor: string | null = null;` then a do { ... } while (cursor !== null) loop:
//         url = new URL('http://alerts.local/api/alerts'); set 'cursor' only when not null;
//         `const body: unknown = await (await fetcher(url)).json()`;
//         if (!isAlertPage(body)) throw new Error(`bad page at cursor ${cursor}`);
//         `yield* body.alerts`; cursor = body.cursor.

// STEP 4.2 — for await pulls items one by one. break stops the generator: no more pages.
// TODO: `for await (const alert of allAlerts(alertFetch))` — log '4.2 firing:', alert.id,
//       alert.service for firing alerts. Then log '4.2 requests:', requests.
//       Reset with `requests.length = 0`. Loop again, but log '4.2 first firing:', alert.id
//       and `break` at the first firing alert. Log '4.2 requests after break:', requests.

// STEP 4.3 — POST a JSON body: method, content-type header, JSON.stringify.
// TODO: `const silenceFetch: typeof fetch = async (_input, init) => { ... }` that parses
//       String(init?.body) into `const draft: unknown` and returns
//       Response.json({ id: 'sil-42', draft, method: init?.method }, { status: 201 }).
//       `const created = await silenceFetch('http://alerts.local/api/silences', { method: 'POST',
//         headers: { 'content-type': 'application/json' },
//         body: JSON.stringify({ matcher: 'service=inventory-api', minutes: 30 }) })`.
//       Log '4.3', created.status, await created.json().

// STEP 4.4 — Map every failure to a result union. Callers branch; nothing escapes as a throw.
// TODO: `type Result<T> = { ok: true; value: T } | { ok: false; error: 'network' | 'invalid-json' }
//          | { ok: false; error: 'http'; status: number }`.
//       `async function getJson(fetcher: typeof fetch, url: string): Promise<Result<unknown>>`:
//         try fetch (catch -> network); !response.ok -> http with status;
//         try response.json() (catch -> invalid-json); else ok with the value.
//       `function explain(result: Result<unknown>): string` — ok -> `ok ${JSON.stringify(value)}`;
//         switch on result.error: 'http' -> `http ${status}` plus ' (slow down)' for 429,
//         'network' -> 'network (no response at all)', 'invalid-json' -> 'invalid-json (proxy error page?)',
//         default -> `const unreachable: never = result; return unreachable;`.
//       For each [name, fetcher] of Object.entries(fakes):
//         log '4.4', name.padEnd(8), explain(await getJson(fetcher, 'http://x.local/')).

// TRY 4.4 — add `| { ok: false; error: 'timeout' }` to Result. What does the never line say?

export type { Alert };
export { alertFetch, isAlertPage, fakes };
