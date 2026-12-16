/**
 * Module 01 · Code-along 2 — Objects, arrays, functions and closures
 *
 * Run it:  npm run lab -- 01 walk 2
 */

// Given: one health-check target, some defaults, and recent status codes.
const target = {
  name: 'checkout-api',
  url: 'http://localhost:4020/services/checkout-api/health',
  timeoutMs: 2000,
};
const defaults = { timeoutMs: 5000, retries: 2, tags: ['tier-1'] };
const statuses = [200, 200, 503, 200, 429];
console.log('given:', target.name, defaults.retries, statuses.length);

// STEP 2.1 — Destructuring with defaults.
// TODO: const { name, timeoutMs, retries = 0 } = target;
//       const [first, , third] = statuses;
//       Log '2.1' with name, timeoutMs, retries, first, third.

// STEP 2.2 — Spread: later keys win, and copies are shallow.
// TODO: const merged = { ...defaults, ...target }; log '2.2 merged'. Whose timeoutMs won?
// TODO: const copy = { ...defaults }; push 'paged' onto copy.tags; log '2.2 shallow', defaults.tags.
// TODO: const deep = structuredClone(defaults); push 'night-shift' onto deep.tags;
//       log '2.2 deep', defaults.tags, deep.tags.

// STEP 2.3 — Arrow functions and array methods.
// TODO: const isError = (status) => status >= 500;
//       errorCount = statuses.filter(isError).length
//       classes    = statuses.map((status) => `${Math.floor(status / 100)}xx`)
//       perStatus  = statuses.reduce(...) counting each status code into an object
//       Log '2.3' with errorCount, classes, perStatus.

// STEP 2.4 — Closures: state that only the returned functions can reach.
// TODO: write createRateTracker(windowSize). Keep `const recent = []` inside it and return
//       { record(ok), errorRate() }. record pushes and drops the oldest past windowSize;
//       errorRate returns failures / recorded (0 when empty).
//       Record every status (ok = !isError(status)) into createRateTracker(4).
//       Make a second tracker `other` and log '2.4', tracker.errorRate(), other.errorRate().

// TRY 2.4 — uncomment: can you reach the array from outside?
// console.log('TRY 2.4', tracker.recent);
