/**
 * Session 05 · Code-along 2 — Where the types for packages come from
 *
 * Run it:    npm run lab -- 05 walk 2
 * Check it:  npm run typecheck
 *
 * Look inside node_modules (from the repo root). Each command prints the "types" entry of a package.json:
 *   node -p "require('./node_modules/zod/package.json').types"          a package that ships its own types
 *   node -p "require('./node_modules/@types/node/package.json').types"  types from DefinitelyTyped
 *   node -p "require('./node_modules/ms/package.json').types"           no types at all
 */

// STEP 2.1 — zod ships its own types (bundled). Hover over `z`, then over `Service.options`.
// TODO: import { z } from 'zod';
//       const Service = z.enum(['checkout-api', 'inventory-api', 'payments-api']);
//       console.log('2.1 services:', Service.options.join(', '));

// STEP 2.2 — Node's built-in modules. Node itself has no types; they come from the @types/node package.
// TODO: import { basename } from 'node:path';
//       console.log('2.2 log file:', basename('/var/log/checkout-api/access.log'));

// STEP 2.3 — ms is plain JavaScript with no types. Type this import and read the error.
// TODO: import ms from 'ms';
//       const windowMs = ms('5m');
//       console.log('2.4', windowMs, ms(300_000), ms(300_000, { long: true }));

// STEP 2.4 — create walkthrough/types/ms.d.ts with an ambient module declaration:
//   declare module 'ms' {
//     /** '5m' → 300000. Returns undefined when the text isn't a duration. */
//     function ms(value: string): number | undefined;
//     /** 300000 → '5m'; with { long: true }, '5 minutes'. */
//     function ms(value: number, options?: { long: boolean }): string;
//     export default ms;
//   }

// TRY 2.5 — the declaration has overloads. Uncomment: which overload does the checker pick, and why does it fail?
// ms(true);

export {};
