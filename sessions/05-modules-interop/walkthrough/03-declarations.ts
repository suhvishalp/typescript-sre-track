/**
 * Session 05 · Code-along 3 — Declaration files: types for JavaScript you keep (trainer's finished version)
 *
 * Run it:    npm run lab -- 05 walk 3
 *            DEPLOY_ENV=production npm run lab -- 05 walk 3
 *            (PowerShell: $env:DEPLOY_ENV='production'; npm run lab -- 05 walk 3; Remove-Item Env:DEPLOY_ENV)
 * Check it:  npm run typecheck
 *
 * helpers/legacy-ops.js is plain JavaScript. This repo's tsconfig has no allowJs, so the checker never reads
 * .js files: it only knows what a .d.ts file next to the .js tells it.
 */

// STEP 3.1 — import from a JavaScript file. Without helpers/legacy-ops.d.ts this is TS7016.
import {
  DEFAULT_BASE_MS,
  backoffDelays,
  maskSecret,
} from './helpers/legacy-ops.js';

// STEP 3.2 — once the .d.ts exists, hover over backoffDelays: the types come from the declaration file.
console.log(
  '3.2 retry delays:',
  backoffDelays(4).join(', '),
  'ms, base',
  DEFAULT_BASE_MS,
);
console.log('3.2 routing key:', maskSecret('rk_live_8f3a2c9d'));

// TRY 3.3 — make the declaration lie: see the TRY at the bottom of helpers/legacy-ops.d.ts.

// STEP 3.4 — helpers/env.d.ts adds DEPLOY_ENV to process.env. Hover over deployEnv.
const deployEnv = process.env.DEPLOY_ENV ?? 'staging';
console.log('3.4 deploying to', deployEnv);

// TRY 3.5 — someone types 'prod' instead of 'production'. Uncomment: what does the checker say?
// if (process.env.DEPLOY_ENV === 'prod') console.log('careful: production');
