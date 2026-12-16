/**
 * Module 04 · Code-along 4 — Bounded concurrency and async iteration
 *
 * Run it:    npm run lab -- 04 walk 4
 * Check it:  npm run typecheck
 */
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

const log = [
  '2026-12-16T09:00:01.120Z checkout-api GET /cart 200 123ms req-7f3a',
  '2026-12-16T09:00:01.410Z payments-api POST /charge 502 3010ms req-7f3b',
  '2026-12-16T09:00:02.007Z inventory-api GET /items/42 200 88ms req-7f3c',
  '2026-12-16T09:00:02.300Z payments-api POST /charge 504 3002ms req-7f3d',
].join('\n');

// STEP 4.1 — Promise.all over a big list starts everything at once. Predict the peak.
// TODO: await Promise.all(keys.map(purge));
//       Log '4.1 Promise.all peak in flight:' peak

// STEP 4.2 — a worker pool: N workers pull from one shared queue.
// TODO: async function pool<T>(items: readonly T[], limit: number,
//                              task: (item: T) => Promise<unknown>): Promise<void>
//         const queue = [...items];
//         async function worker(): Promise<void> {
//           for (let item = queue.shift(); item !== undefined; item = queue.shift()) await task(item);
//         }
//         await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
//       peak = 0; const done: string[] = [];
//       await pool(keys, 3, async (key) => done.push(await purge(key)));
//       Log '4.2 pool peak in flight:' peak '· purged:' done.length
//       Log '4.2 finish order:' done.slice(0, 6).join(' ')

// STEP 4.3 — an async generator: produce values over time; for await consumes them.
// TODO: async function* incidentPages(): AsyncGenerator<string[]>
//         const pages = [['INC-101', 'INC-102'], ['INC-103'], []];
//         for each page: await sleep(10); if the page is empty, return; otherwise yield page;
//       for await (const page of incidentPages()) log '4.3 page:' page.join(', ')

// STEP 4.4 — readline is an async iterable too; break stops reading early.
// TODO: const rl = createInterface({ input: Readable.from([log]), crlfDelay: Infinity });
//       for await (const line of rl):
//         const [, service, , , status, , requestId] = line.split(' ');
//         on the first status starting with '5': log '4.4 first 5xx:' service status requestId; break;

// TRY 4.2 — the pool's task must return a promise. What does the checker say?
// await pool(keys, 3, (key) => key.length);

// Keeps lint quiet until you use these names. Delete this when you are done.
void [keys, purge, log, createInterface, Readable];
