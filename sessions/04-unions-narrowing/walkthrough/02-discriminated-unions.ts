/**
 * Session 04 · Code-along 2 — Discriminated unions and exhaustive switches
 *
 * Run it:    npm run lab -- 04 walk 2
 * Check it:  npm run typecheck
 *
 * "TODO (type it)": type it yourself. "TODO (uncomment)": select and press Ctrl+/ (Cmd+/ on Mac).
 */

// The problem: one object type with every field optional. Nothing stops nonsense.
interface LooseResult {
  kind: string;
  latencyMs?: number;
  sloMs?: number;
  status?: number;
  afterMs?: number;
}
const nonsense: LooseResult = { kind: 'dwon', latencyMs: 87 }; // typo, wrong fields: no error
console.log('2.0 accepted without complaint:', JSON.stringify(nonsense));

// STEP 2.1 — a discriminated union: each variant has a literal `kind` and only the fields it needs.
// TODO (type it):
// type CheckResult =
//   | { kind: 'ok'; latencyMs: number }
//   | { kind: 'slow'; latencyMs: number; sloMs: number }
//   | { kind: 'down'; status: number }
//   | { kind: 'timeout'; afterMs: number };

// TRY 2.1 — this function reads latencyMs before checking kind. What does the checker say?
// function peek(result: CheckResult): number {
//   return result.latencyMs;
// }

// STEP 2.2 — assertNever accepts only `never`: the type with no values left.
// TODO (type it):
// function assertNever(value: never): never {
//   throw new Error(`unexpected value: ${JSON.stringify(value)}`);
// }

// STEP 2.3 — switch on the discriminant. Inside each case, the checker knows the variant.
// TODO (type it):
// function describe(result: CheckResult): string {
//   switch (result.kind) {
//     case 'ok':
//       return `OK (${result.latencyMs} ms)`;
//     case 'slow':
//       return `SLOW (${result.latencyMs} ms, SLO ${result.sloMs} ms)`;
//     case 'down':
//       return `DOWN (HTTP ${result.status})`;
//     case 'timeout':
//       return `TIMEOUT (no answer after ${result.afterMs} ms)`;
//     default:
//       return assertNever(result); // every kind handled, so result is never here
//   }
// }
// TODO (uncomment):
// const results: CheckResult[] = [
//   { kind: 'ok', latencyMs: 123 },
//   { kind: 'slow', latencyMs: 412, sloMs: 300 },
//   { kind: 'down', status: 503 },
//   { kind: 'timeout', afterMs: 5000 },
// ];
// for (const result of results) {
//   console.log('2.3', describe(result));
// }

// TRY 2.4 — a new kind of result. Add this variant to CheckResult above, then run npm run typecheck:
//   | { kind: 'degraded'; errorRate: number }
// Which line is flagged? Add the missing case to make it compile again, then undo.

// TRY 2.5 — a variant that mixes fields. What does the checker say?
// const wrong: CheckResult = { kind: 'down', latencyMs: 87 };
