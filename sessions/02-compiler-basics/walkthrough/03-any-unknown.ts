/**
 * Session 02 · Code-along 3 — any, unknown, never and void  (trainer's finished version)
 *
 * Run it:    npm run lab -- 02 walk 3
 * Check it:  npm run typecheck
 */

// Given: a health-check result as text, the way it arrives from a file or an API.
// Someone sent latencyMs as a string.
const body = '{"service":"payments-api","latencyMs":"2003"}';

// STEP 3.1 — any: JSON.parse returns `any`, and any switches the checker off.
const loose = JSON.parse(body); // hover: any
const withWarmup = loose.latencyMs + 100; // no error: anything goes with any
const name: number = loose.service; // no error either, and it's wrong
console.log('3.1', withWarmup, typeof name); // the any spread to withWarmup and name

// STEP 3.2 — unknown: "I don't know what this is yet". You must check before you use it.
const data: unknown = JSON.parse(body);
console.log('3.2', typeof data);

// TRY 3.2 — uncomment: use an unknown value without a check. (TS18046)
// console.log(data.latencyMs);

// STEP 3.3 — never: a function that never returns, because it always throws.
function fail(message: string): never {
  throw new Error(message);
}

function readLatency(value: unknown): number {
  if (
    typeof value === 'object' &&
    value !== null &&
    'latencyMs' in value &&
    typeof value.latencyMs === 'number'
  ) {
    return value.latencyMs;
  }
  return fail(`latencyMs must be a number, got ${JSON.stringify(value)}`);
}

try {
  readLatency(data);
} catch (error) {
  console.log('3.3', error instanceof Error ? error.message : error);
}
const sloMs =
  Number(process.env.SLO_MS ?? '300') || fail('SLO_MS is not a number');
console.log('3.3 sloMs is a number:', sloMs); // hover sloMs: number, because fail returns never

// TRY 3.3 — uncomment: a "never" function that can return. (TS2534)
// function failQuietly(message: string): never {
//   console.error(message);
// }

// STEP 3.4 — void: a function that returns nothing useful.
function log(message: string): void {
  console.log(message);
}
log('3.4 log returns void');
const latencies = [123, 48, 287].map((ms) => ms + 100); // map returns a new array
console.log('3.4', latencies);

// TRY 3.4 — uncomment each: use a void result. (TS1345, TS2322)
// if (log('hello')) console.log('logged');
// const doubled: number[] = [123, 48].forEach((ms) => ms * 2);
