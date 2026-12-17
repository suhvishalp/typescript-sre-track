// Types for legacy-ops.js. A declaration file holds types only: no bodies, no values.
// The code is in the .js file; this file is a promise to the checker about what that code does.

// STEP 3.2 — one declaration per export of legacy-ops.js.
export declare const DEFAULT_BASE_MS: number;
export declare function backoffDelays(
  attempts: number,
  baseMs?: number,
): number[];
export declare function maskSecret(secret: string): string;

// TRY 3.3 — make the declaration lie: change maskSecret's return type to number, and in
//           03-declarations.ts add .toFixed(0) after maskSecret('rk_live_8f3a2c9d'). Does the checker
//           complain? What happens when it runs?
