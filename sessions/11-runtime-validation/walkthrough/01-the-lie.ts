/**
 * Session 11 · Code-along 1 — The lie: `as` and JSON.parse
 *
 * Run it:    npm run lab -- 11 walk 1
 * Check it:  npm run typecheck
 *
 * A probe config arrives as JSON text: from a file someone hand-edited, an env var, an HTTP body.
 * The compiler checks every line of this file and finds nothing wrong. Watch what happens at runtime.
 */

type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';

interface ProbeConfig {
  service: ServiceName;
  sloMs: number;
  endpoints: string[];
}

// What actually arrived: sloMs is a string, and someone wrote "endpoint" instead of "endpoints".
const text =
  '{ "service": "checkout-api", "sloMs": "300", "endpoint": "/health" }';

// STEP 1.1 — JSON.parse returns `any`. `as` tells the checker "trust me". Nothing is checked.
// TODO: const config = JSON.parse(text) as ProbeConfig;
//       console.log('1.1 parsed config for', config.service);

// STEP 1.2 — the type says number, the value is a string. No error, just a wrong answer.
// TODO: const budgetMs = config.sloMs + 50;
//       console.log('1.2 budget with 50 ms warm-up:', budgetMs);
//       console.log('1.2 typeof config.sloMs at runtime:', typeof config.sloMs);

// STEP 1.3 — `any` spreads: no `as` anywhere, and the checker still believes every line.
// TODO: const raw = JSON.parse(text);
//       const slo: number = raw.sloMs;
//       const missing: string[] = raw.endpoints;
//       console.log('1.3 slo is a', typeof slo, '· endpoints is', missing);

// STEP 1.4 — `unknown` is the honest type: you must check before you use it.
// TODO: const honest: unknown = JSON.parse(text);
//       if (typeof honest === 'object' && honest !== null && 'sloMs' in honest) {
//         console.log('1.4 sloMs is there, its type is', typeof honest.sloMs);
//       }
// TRY 1.4a — after typing STEP 1.4, uncomment: error TS18046, 'honest' is of type 'unknown'.
// console.log(honest.sloMs);

// STEP 1.5 — the crash happens far from the parse, in code that "can't fail".
// TODO: for (const endpoint of config.endpoints) {
//         console.log('1.5 probing', endpoint);
//       }
//       console.log('1.5 never printed');

// Delete these two lines once you have typed STEP 1.1.
void text;
export type { ProbeConfig };
