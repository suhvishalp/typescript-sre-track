/**
 * Session 01 · Code-along 3 — Three ways to run TypeScript, and what tsc emits
 *
 * Run it three ways (from the repo root):
 *   npm run lab -- 01 walk 3                                   tsx: strips types, runs, no type check
 *   node sessions/01-setup/walkthrough/03-runners.ts           Node 24: strips types, runs, no type check
 *   npx tsc sessions/01-setup/walkthrough/03-runners.ts --outDir dist/emit --module nodenext --target es2022
 *   node dist/emit/03-runners.js                               tsc: checks, then emits plain JavaScript
 */

// STEP 3.1 — a type alias and an interface: they exist only for the checker.
// TODO: type Verdict = 'ok' | 'slow';
//       interface Probe {
//         readonly service: string;
//         latencyMs: number;
//       }

// STEP 3.2 — a function with typed parameters and a typed return value.
// TODO: function classify(probe: Probe, sloMs: number): Verdict {
//         return probe.latencyMs > sloMs ? 'slow' : 'ok';
//       }
//       const probe: Probe = { service: 'inventory-api', latencyMs: 412 };
//       console.log('3.2', probe.service, 'is', classify(probe, 300));
//       console.log('3.2 at runtime it is a plain object:', JSON.stringify(probe));

// TRY 3.3 — an enum is not only a type: it becomes real JavaScript code.
// Run this file with node (it fails) and with tsx (it works). Then emit it with tsc and look.
// enum Severity { Warning, Critical }
// console.log('3.3 Severity.Critical is', Severity.Critical);

export {};
