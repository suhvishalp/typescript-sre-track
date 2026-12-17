/**
 * Session 02 · Code-along 4 — What strict mode turns on
 *
 * Run it:    npm run lab -- 02 walk 4
 * Check it:  npm run typecheck
 *
 * This repo's tsconfig.json has "strict": true. To see what that changes, we check a
 * snippet of legacy code with different settings, then write the strict-safe version.
 */
import { showErrors } from './helpers/compiler.js';

// Given: legacy code that compiles with strict off. Every line marked ! is a bug waiting to happen.
const legacy = `function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil((p / 100) * sorted.length) - 1];
}
const counts = new Map<string, number>();
counts.set('checkout-api', counts.get('checkout-api') + 1);   // !
const match = 'GET /cart 200'.match(/ (\\d{3})$/);
console.log(match[1]);                                          // !
try {
  JSON.parse('{');
} catch (error) {
  console.log(error.message);                                   // !
}
`;

// STEP 4.1 — strict off, then on. Same code, different verdict.
// TODO: showErrors('4.1', legacy, { strict: false });
//       showErrors('4.1', legacy, { strict: true });

// STEP 4.2 — strict is a group of flags. Switch them on one at a time.
// TODO: showErrors('4.2', legacy, { noImplicitAny: true });
//       showErrors('4.2', legacy, { strictNullChecks: true });
//       showErrors('4.2', legacy, { useUnknownInCatchVariables: true });

// STEP 4.3 — the strict-safe version. Each fix is one small, honest change.
// TODO: function percentile(values: number[], p: number): number {
//         const sorted = [...values].sort((a, b) => a - b);
//         return sorted[Math.ceil((p / 100) * sorted.length) - 1] ?? 0;
//       }
//       const counts = new Map<string, number>();
//       counts.set('checkout-api', (counts.get('checkout-api') ?? 0) + 1);
//       const match = 'GET /cart 200'.match(/ (\d{3})$/);
//       if (match !== null) console.log('4.3 status', match[1]);
//       try {
//         JSON.parse('{');
//       } catch (error) {
//         console.log('4.3', error instanceof Error ? error.name : String(error));
//       }
//       console.log('4.3', percentile([123, 48, 287], 95), counts.get('checkout-api'));

// Keeps lint quiet until you use them. Delete these lines when you are done.
void showErrors;
void legacy;
