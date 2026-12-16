/**
 * Module 01 · Code-along 4 — The event loop: predict the output
 *
 * Run it:  npm run lab -- 01 walk 4
 *
 * Write your predicted order on paper BEFORE you run each step.
 */

// Given: a pause between steps so each step's output stays together.
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

// STEP 4.1 — Synchronous code, then microtasks, then timers.
// TODO: in this order, write:
//       console.log('4.1 A sync start');
//       setTimeout(() => console.log('4.1 B timer 0ms'), 0);
//       Promise.resolve().then(() => console.log('4.1 C promise.then'));
//       queueMicrotask(() => console.log('4.1 D queueMicrotask'));
//       console.log('4.1 E sync end');
await settle();

// STEP 4.2 — await gives the turn back to the caller.
// TODO: write async function check(service) that logs `4.2 start ${service}`,
//       does `await null;`, then logs `4.2 end ${service}`.
//       Call check('checkout-api') and check('payments-api') WITHOUT await,
//       then log '4.2 both calls returned'.
await settle();

// STEP 4.3 — Busy code blocks every callback, timers included.
// TODO: const started = Date.now();
//       setTimeout that logs `4.3 timer asked for 10ms, ran after ${Date.now() - started}ms`, 10 ms.
//       Then busy-wait: while (Date.now() - started < 200) { /* comment */ }
//       Then log '4.3 loop finished'.
await settle();
