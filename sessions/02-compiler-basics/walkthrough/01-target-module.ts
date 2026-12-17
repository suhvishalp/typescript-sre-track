/**
 * Session 02 · Code-along 1 — What target and module change in the emitted JavaScript
 *
 * Run it:    npm run lab -- 02 walk 1
 * Check it:  npm run typecheck
 *
 * The same small TypeScript file, compiled with different tsconfig settings.
 * Predict before each run: what will the JavaScript look like?
 */
import { showEmit } from './helpers/compiler.js';

// Given: a tiny module with an import, a class field, optional chaining (?.) and ?? .
const source = `import { defaults } from './defaults.js';

export class Probe {
  failures = 0;
}

export function sloFor(service: string, overrides?: Record<string, number>): number {
  return overrides?.[service] ?? defaults.sloMs;
}
`;

// STEP 1.1 — this repo's settings: modern JavaScript, ES modules. Only the types disappear.
// TODO: showEmit('1.1 this repo', source, { target: 'es2022', module: 'nodenext' });

// STEP 1.2 — an older target: ?. and ?? did not exist in ES2017, so tsc rewrites them.
// TODO: showEmit('1.2 older target', source, { target: 'es2017', module: 'nodenext' });

// STEP 1.3 — ES5 and CommonJS: no class, no const; require() and exports instead of import/export.
// TODO: showEmit('1.3 ES5 + CommonJS', source, { target: 'es5', module: 'commonjs' });

// TRY 1.4 — moduleResolution: NodeNext. Uncomment, then hover the red underline (TS2835).
// import { showErrors } from './helpers/compiler';

// Keeps lint quiet until you use them. Delete these lines when you are done.
void showEmit;
void source;
