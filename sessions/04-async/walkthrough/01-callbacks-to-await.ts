/**
 * Module 04 · Code-along 1 — Callbacks → promises → async/await, and the event loop
 *
 * Run it:    npm run lab -- 04 walk 1
 * Check it:  npm run typecheck
 */
import { setTimeout as sleep } from 'node:timers/promises';

type Health = 'ok' | 'degraded' | 'down';
const fleet: Record<string, Health> = {
  'checkout-api': 'ok',
  'inventory-api': 'degraded',
};

// A callback-style API, the way older Node libraries look: error first, result second.
function pingCallback(
  service: string,
  done: (error: Error | null, status?: Health) => void,
): void {
  setTimeout(() => {
    const status = fleet[service];
    if (status === undefined) done(new Error(`unknown service ${service}`));
    else done(null, status);
  }, 20);
}

// STEP 1.1 — callbacks: the result arrives later, inside the function you passed.
// TODO: call pingCallback('checkout-api', (error, status) => { ... })
//       log '1.1 callback error:' error.message, or '1.1 callback status:' status.
//       After the call (outside the callback) log '1.1 this line prints first'.
//       Then: await sleep(50);   (gives the callback time to run before step 1.2)

// STEP 1.2 — wrap it once in a Promise; resolve on success, reject on error.
// TODO: function ping(service: string): Promise<Health> {
//         return new Promise((resolve, reject) => {
//           call pingCallback; reject(error ?? new Error('no status')) when error or status is undefined,
//           otherwise resolve(status).
//         });
//       }
//       ping('inventory-api').then((status) => console.log('1.2 then:', status));
//       await sleep(50);

// STEP 1.3 — async/await: reads top to bottom; try/catch handles rejections.
// TODO: async function report(service: string): Promise<string>
//         try: const status = await ping(service); return `${service} is ${status}`;
//         catch: return `${service} check failed: ${(error as Error).message}`;
//       Log '1.3' with await report('checkout-api') and with await report('search-api').

// STEP 1.4 — the event loop. Predict the order before you run it!
// TODO: const order: string[] = [];
//       setTimeout(() => {
//         setTimeout(() => order.push('timeout'), 0);
//         setImmediate(() => order.push('immediate'));
//         Promise.resolve().then(() => order.push('promise'));
//         process.nextTick(() => order.push('nextTick'));
//         order.push('sync');
//       }, 0);
//       await sleep(20);
//       console.log('1.4 order:', order.join(' → '));

// STEP 1.5 — blocking the loop: a timer due in 10 ms fires late if sync code hogs the thread.
// TODO: const scheduled = performance.now();
//       const lag = new Promise<number>((resolve) =>
//         setTimeout(() => resolve(performance.now() - scheduled), 10));
//       Busy-wait for 200 ms: const busyUntil = performance.now() + 200;
//                             while (performance.now() < busyUntil) { /* comment */ }
//       Log '1.5 timer due after 10 ms fired after ~' Math.round((await lag) / 100) * 100 'ms'

// TRY 1.2 — a Promise<Health> is not a Health. What does the checker say?
// const direct: Health = ping('checkout-api');

// Keeps lint quiet until you use these names. Delete this when you are done.
void pingCallback;
void sleep;
