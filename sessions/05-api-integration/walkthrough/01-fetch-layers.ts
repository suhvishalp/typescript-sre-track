/**
 * Module 05 · Code-along 1 — fetch: HTTP status vs body
 *
 * Run it:    npm run lab -- 05 walk 1
 * Check it:  npm run typecheck
 *
 * No network: every "server" is a fake fetch built with the standard Response class.
 * TRY lines are experiments: uncomment one, observe, then comment it out again.
 */

const url = 'http://status.local/services/checkout-api/health';

// STEP 1.1 — fetch is just a function. A fake one has the same type: typeof fetch.
// TODO: `export const okFetch: typeof fetch = async () => Response.json({...})` returning
//       { status: 'ok', version: '1.4.2', checks: { db: 'ok', cache: 'ok' } }.
//       `const first = await okFetch(url)`.
//       Log '1.1', first.status, first.ok, first.headers.get('content-type').
//       Then log '1.1 body:', await first.json().

// STEP 1.2 — A 503 RESOLVES. Nothing throws. Look at status/ok yourself; the body still parses.
// TODO: `export const downFetch: typeof fetch` returning
//       Response.json({ status: 'down', version: '3.2.0', checks: { db: 'down' } }, { status: 503 }).
//       `const down = await downFetch(url)`. Log '1.2', down.status, down.ok.
//       Then log '1.2 body:', await down.json().

// STEP 1.3 — Transport failure: fetch REJECTS only when no response arrived at all.
// TODO: `export const offlineFetch: typeof fetch` — an async function that throws
//       new TypeError('fetch failed'). Await it inside try; in the catch log
//       '1.3 rejected:', error instanceof TypeError, String(error).

// STEP 1.4 — A proxy error page is not JSON. Read the body once, as text, then decide.
// TODO: `export const gatewayFetch: typeof fetch` returning
//       new Response('<html>502 Bad Gateway</html>', { status: 502 }).
//       `const gateway = await gatewayFetch(url)` and `const text = await gateway.text()`.
//       Log '1.4', gateway.status, gateway.ok, text.
//       In a try, JSON.parse(text); in the catch log '1.4 parse:', error instanceof SyntaxError.

// TRY 1.4 — a body is a stream: it can be read only once. What happens at runtime?
// console.log(await gateway.json());

export { url };
