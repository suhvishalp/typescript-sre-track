/**
 * Session 11 · Code-along 2 — Validating by hand: unknown in, Result out
 *
 * Run it:    npm run lab -- 11 walk 2
 * Check it:  npm run typecheck
 *
 * The same probe config as code-along 1, but now the parser takes `unknown`, checks every field,
 * and returns a Result: the typed config, or every problem with the path where it was found.
 */

type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';

interface ProbeConfig {
  service: ServiceName;
  sloMs: number;
  endpoints: string[];
}

type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

const SERVICES: readonly ServiceName[] = [
  'checkout-api',
  'inventory-api',
  'payments-api',
];

// STEP 2.1 — small type predicates (Session 04). Each one checks a value at runtime and teaches the checker.
// These are written for you: read them with the trainer.
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isServiceName(value: unknown): value is ServiceName {
  return SERVICES.some((service) => service === value);
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  );
}

// STEP 2.2 — check one field: return the narrowed value, or record an error with its path.
// TODO: function check<T>(
//         value: unknown,
//         path: string,
//         guard: (value: unknown) => value is T,
//         expected: string,
//         errors: string[],
//       ): T | undefined {
//         if (guard(value)) return value;
//         errors.push(`${path}: expected ${expected}`);
//         return undefined;
//       }

// STEP 2.3 — the parser: unknown in, Result out. It collects every error instead of stopping at the first.
function parseProbeConfig(input: unknown): Result<ProbeConfig, string[]> {
  // TODO: if (!isRecord(input)) {
  //         return { ok: false, error: ['(root): expected an object'] };
  //       }
  //       const errors: string[] = [];
  //       const service = check(input.service, 'service', isServiceName, `one of ${SERVICES.join(' | ')}`, errors);
  //       const sloMs = check(input.sloMs, 'sloMs', isPositiveInteger, 'a positive integer', errors);
  //       const endpoints = check(input.endpoints, 'endpoints', isStringArray, 'an array of strings', errors);
  //       if (service === undefined || sloMs === undefined || endpoints === undefined) {
  //         return { ok: false, error: errors };
  //       }
  //       return { ok: true, value: { service, sloMs, endpoints } };
  void input;
  return { ok: false, error: ['not checked yet'] };
}

// STEP 2.4 — use it. The caller must look at `ok` before it can touch `value`.
const inputs: string[] = [
  '{ "service": "checkout-api", "sloMs": 300, "endpoints": ["/health", "/cart"] }',
  '{ "service": "checkout-api", "sloMs": "300", "endpoint": "/health" }',
  '{ "service": "search-api", "sloMs": -5, "endpoints": ["/health", 42] }',
  '[1, 2, 3]',
];

for (const text of inputs) {
  const result = parseProbeConfig(JSON.parse(text));
  if (result.ok) {
    console.log('2.4 ok:', result.value.service, result.value.endpoints);
  } else {
    console.log('2.4 rejected:', result.error);
  }
}

// TRY 2.5 — uncomment: error TS2339, 'value' does not exist until you have checked `ok`.
// const unchecked = parseProbeConfig({});
// console.log(unchecked.value);

// Delete this line once parseProbeConfig uses the predicates.
void [isRecord, isServiceName, isPositiveInteger, isStringArray];
