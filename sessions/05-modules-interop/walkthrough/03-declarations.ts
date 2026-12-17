/**
 * Session 05 · Code-along 3 — Declaration files: types for JavaScript you keep
 *
 * Run it:    npm run lab -- 05 walk 3
 *            DEPLOY_ENV=production npm run lab -- 05 walk 3
 *            (PowerShell: $env:DEPLOY_ENV='production'; npm run lab -- 05 walk 3; Remove-Item Env:DEPLOY_ENV)
 * Check it:  npm run typecheck
 *
 * helpers/legacy-ops.js is plain JavaScript. This repo's tsconfig has no allowJs, so the checker never reads
 * .js files: it only knows what a .d.ts file next to the .js tells it.
 */

// STEP 3.1 — import from a JavaScript file. Type this import and read the error.
// TODO: import { DEFAULT_BASE_MS, backoffDelays, maskSecret } from './helpers/legacy-ops.js';

// STEP 3.2 — create helpers/legacy-ops.d.ts, next to the .js file:
//   export declare const DEFAULT_BASE_MS: number;
//   export declare function backoffDelays(attempts: number, baseMs?: number): number[];
//   export declare function maskSecret(secret: string): string;
// Then hover over backoffDelays here: the types come from the declaration file.
// TODO: console.log('3.2 retry delays:', backoffDelays(4).join(', '), 'ms, base', DEFAULT_BASE_MS);
//       console.log('3.2 routing key:', maskSecret('rk_live_8f3a2c9d'));

// TRY 3.3 — make the declaration lie: in legacy-ops.d.ts change maskSecret's return type to number, and
//           here add .toFixed(0) after maskSecret('rk_live_8f3a2c9d'). Does the checker complain? Run it.

// STEP 3.4 — type the two lines and hover over deployEnv. Then create helpers/env.d.ts:
//   declare global {
//     namespace NodeJS {
//       interface ProcessEnv {
//         /** Where a deploy goes. Unset means staging. */
//         DEPLOY_ENV?: 'production' | 'staging';
//       }
//     }
//   }
//   export {};
// and hover over deployEnv again.
// TODO: const deployEnv = process.env.DEPLOY_ENV ?? 'staging';
//       console.log('3.4 deploying to', deployEnv);

// TRY 3.5 — someone types 'prod' instead of 'production'. Uncomment: what does the checker say?
// if (process.env.DEPLOY_ENV === 'prod') console.log('careful: production');

export {};
