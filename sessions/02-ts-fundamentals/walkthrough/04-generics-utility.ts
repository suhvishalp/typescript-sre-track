/**
 * Module 02 · Code-along 4 — Generics and utility types
 *
 * Run it:    npm run lab -- 02 walk 4
 * Check it:  npm run typecheck
 */

// STEP 4.1 — A generic function keeps the caller's type.
// TODO: function firstOr<T>(items: readonly T[], fallback: T): T  → items[0] ?? fallback
//       const firstPort = firstOr([4020, 4021], 80);   hover
//       const firstHost = firstOr([], 'localhost');    hover
//       Log '4.1', firstPort, firstHost.

// STEP 4.2 — Result<T, E>: success or failure, as a value.
// TODO: type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
// TODO: function parsePort(raw: string): Result<number, string>
//       Number(raw) must be an integer from 1 to 65535, else
//       { ok: false, error: `invalid port: "${raw}"` }.
//       For each of '4020', '', '70000' log '4.2' with the value or the error.

// TRY 4.2 — uncomment: read .value without checking .ok.
// console.log(parsePort('4020').value);

// STEP 4.3 — Partial for overrides, Pick for a narrower view.
// TODO: interface CheckSettings { intervalSeconds: number; timeoutMs: number; retries: number }
//       const defaults: CheckSettings = { intervalSeconds: 30, timeoutMs: 2000, retries: 2 };
//       function withOverrides(base: CheckSettings, overrides: Partial<CheckSettings>): CheckSettings
//         → { ...base, ...overrides }
//       type TimingOnly = Pick<CheckSettings, 'intervalSeconds' | 'timeoutMs'>;
//       const payments = withOverrides(defaults, { timeoutMs: 1000 });
//       const timing: TimingOnly = { intervalSeconds: 10, timeoutMs: 500 };
//       Log '4.3', payments, timing.

// STEP 4.4 — Record<Service, T>: one entry for every service, checked.
// TODO: type Service = 'checkout-api' | 'inventory-api' | 'payments-api';
//       const onCall: Record<Service, string> = { 'checkout-api': 'team-cart',
//         'inventory-api': 'team-stock', 'payments-api': 'team-money' };
//       Log '4.4', onCall['payments-api'], Object.keys(onCall).length.

// TRY 4.4 — uncomment: forget one service.
// const partialRota: Record<Service, string> = { 'checkout-api': 'a', 'inventory-api': 'b' };

export {};
