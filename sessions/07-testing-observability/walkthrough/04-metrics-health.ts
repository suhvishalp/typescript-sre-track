/**
 * Module 07 · Code-along 4 — Metrics text and health endpoints
 *
 * Run it:    npm run lab -- 07 walk 4
 * Check it:  npm run typecheck
 *
 * The server binds port 0 (or $PORT), calls itself once per route, then closes.
 * TRY lines are experiments: change one, observe, then change it back.
 */

// TODO (STEP 4.4): import { createServer } from 'node:http';
//                  import type { AddressInfo } from 'node:net';

// STEP 4.1 — A counter only goes up; a gauge goes up and down.
// TODO: const checksTotal = new Map<string, number>(); let inflightChecks = 0;
// TODO: function recordCheck(service: string): void — add 1 to that service's count
//       (use `?? 0` for the first time).
// TODO: inflightChecks += 2; recordCheck('checkout-api') twice; recordCheck('payments-api');
//       inflightChecks -= 1;

// STEP 4.2 — The Prometheus text format: HELP, TYPE, then one sample per line.
// TODO: function renderMetrics(): string — return these lines joined by '\n', plus a final '\n':
//         '# HELP checks_total Health checks run, by service.'
//         '# TYPE checks_total counter'
//         one `checks_total{service="${service}"} ${n}` per Map entry
//         '# HELP inflight_checks Health checks running right now.'
//         '# TYPE inflight_checks gauge'
//         `inflight_checks ${inflightChecks}`
// TODO: console.log(renderMetrics());

// STEP 4.3 — /healthz: "is this process alive?"  /readyz: "should I get traffic?"
// TODO: type DependencyState = 'ok' | 'degraded' | 'down';
//       const dependencies: Record<string, DependencyState> = { db: 'ok', cache: 'down' };
// TODO: function readiness(): { code: number; body: object }
//       ready = every dependency is not 'down'.
//       code 200 or 503; body { status: 'ok' | 'down', version: '1.4.2', checks: dependencies }.

// STEP 4.4 — Serve all three on port 0, call each route once, then close.
// TODO: const server = createServer((req, res) => { ... }) routing on req.url:
//         '/healthz' → 200, JSON {"status":"ok"}
//         '/readyz'  → readiness() code and JSON body
//         '/metrics' → 200, content-type 'text/plain; version=0.0.4', renderMetrics()
//         else       → res.writeHead(404).end()
// TODO: server.listen(Number(process.env.PORT ?? 0), '127.0.0.1', async () => {
//         const { port } = server.address() as AddressInfo;
//         const base = `http://127.0.0.1:${port}`; log it.
//         for each path of ['/healthz', '/readyz', '/metrics']: fetch it, read text(),
//           log `4.4 GET ${path} -> ${response.status} ${text.split('\n')[0]}`.
//         server.close(() => console.log('4.4 server closed'));
//       });

// TRY 4.3 — set cache to 'degraded' instead of 'down'. Should a degraded cache take the pod out of rotation?
