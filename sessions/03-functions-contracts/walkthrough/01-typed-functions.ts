/**
 * Session 03 · Code-along 1 — Typed functions
 *
 * Run it:    npm run lab -- 03 walk 1
 * Check it:  npm run typecheck
 */

type Severity = 'critical' | 'major' | 'minor';

// STEP 1.1 — typed parameters and a typed return value: the function's contract.
// TODO: function errorRate(errors: number, total: number): number {
//         return total === 0 ? 0 : errors / total;
//       }
//       console.log('1.1 error rate', errorRate(12, 4000));

// TRY 1.1a — the wrong argument type:
// errorRate('12', 4000);

// TRY 1.1b — a missing argument:
// errorRate(12);

// TRY 1.1c — a code path with no return. The return type annotation catches it:
// function verdict(latencyMs: number): string {
//   if (latencyMs > 300) return 'slow';
// }

// STEP 1.2 — three ways to say "you may leave this out". Hover over `severity` inside each one.
// TODO: // a) optional parameter: callers may omit it; inside, it is Severity | undefined.
//       function pageOptional(service: string, severity?: Severity): string {
//         return `${service} paged at ${severity ?? 'minor'}`;
//       }
//       // b) default value: callers may omit it; inside, it is always Severity.
//       function pageDefault(service: string, severity: Severity = 'minor'): string {
//         return `${service} paged at ${severity}`;
//       }
//       // c) | undefined: callers must pass something, even if it is undefined.
//       function pageExplicit(service: string, severity: Severity | undefined): string {
//         return `${service} paged at ${severity ?? 'minor'}`;
//       }
//       console.log('1.2', pageOptional('checkout-api'));
//       console.log('1.2', pageDefault('inventory-api'));
//       console.log('1.2', pageDefault('payments-api', 'critical'));
//       console.log('1.2', pageExplicit('payments-api', undefined));

// TRY 1.2a — with `| undefined` the argument is still required:
// pageExplicit('payments-api');

// TRY 1.2b — only the three Severity literals are allowed:
// pageDefault('payments-api', 'urgent');

// STEP 1.3 — rest parameters collect any number of arguments into a typed array.
// TODO: function notify(channel: string, ...oncallers: string[]): string {
//         return `${channel} -> ${oncallers.length} on-caller(s): ${oncallers.join(', ')}`;
//       }
//       const rota = ['dana', 'lee'];
//       console.log('1.3', notify('#inc-checkout', 'sam'));
//       console.log('1.3', notify('#inc-payments', ...rota, 'kim'));
//       console.log('1.3', notify('#inc-quiet'));

// TRY 1.3 — a rest parameter must come last:
// function notifyBad(...oncallers: string[], channel: string): void {}

// STEP 1.4 — function types: a function is a value, and its type can have a name.
// TODO: type Formatter = (service: string, latencyMs: number) => string;
//
//       const plain: Formatter = (service, latencyMs) => `${service} ${latencyMs}ms`;
//       const slack: Formatter = (service, latencyMs) =>
//         `:rotating_light: *${service}* p95 ${latencyMs} ms`;
//
//       function report(format: Formatter): void {
//         console.log('1.4', format('inventory-api', 412));
//       }
//       report(plain);
//       report(slack);

// TRY 1.4 — a function with the wrong shape is not a Formatter:
// report((service: string) => service.length);

// Keeps lint quiet until you use Severity (step 1.2). You can leave it.
export type { Severity };
