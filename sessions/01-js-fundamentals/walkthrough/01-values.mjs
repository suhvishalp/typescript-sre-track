/**
 * Module 01 · Code-along 1 — Values, types and coercion
 *
 * Run it:  npm run lab -- 01 walk 1
 *
 * Plain JavaScript (.mjs), run with node. No type checker is involved.
 * Before every run, predict what each line prints.
 */

// Given: raw strings, as they arrive from a log line, an env var and a CLI flag.
const rawStatus = '200';
const rawRetries = '';
const rawTimeout = '300ms';
console.log('given:', rawStatus, rawRetries, rawTimeout);

// STEP 1.1 — typeof, == and ===.
// TODO: log '1.1', typeof rawStatus, rawStatus == 200 and rawStatus === 200.
// TODO: on a second line log '1.1', '' == 0, null == undefined, null === undefined.

// STEP 1.2 — Turning strings into numbers.
// TODO: log '1.2 Number' with Number(rawStatus), Number(rawRetries), Number(rawTimeout).
// TODO: log '1.2 parseInt' with parseInt(rawTimeout, 10), parseInt('1e3', 10), parseInt('0x1F', 10).
// TODO: log '1.2 NaN' with Number('abc'), NaN === NaN, Number.isNaN(Number('abc')).

// TRY 1.2 — uncomment: predict both lines first.
// console.log('TRY 1.2', '5' * '2', '5' + 2);

// STEP 1.3 — A strict parser: digits only, or undefined.
// TODO: write function toCount(raw) that returns undefined unless raw matches /^\d+$/,
//       and Number(raw) otherwise.
//       Log '1.3' with toCount('3'), toCount(''), toCount('3ms'), toCount('0').

// STEP 1.4 — Truthiness, || and ??.
const env = { RETRIES: '0', TIMEOUT_MS: '' }; // pretend this is process.env
// TODO: log '1.4 falsy' with [0, '', null, undefined, NaN, false].map(Boolean).
// TODO: log '1.4 truthy' with ['0', 'false', [], {}].map(Boolean).
// TODO: const retriesOr = toCount(env.RETRIES) || 3;
//       const retriesNullish = toCount(env.RETRIES) ?? 3;
//       const timeoutMs = toCount(env.TIMEOUT_MS) ?? 5000;
//       Log '1.4' with { retriesOr, retriesNullish, timeoutMs }. Which retry count is right?
console.log('1.4 env given:', env);
