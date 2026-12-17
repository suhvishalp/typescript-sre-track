/**
 * Session 05 · Code-along 1 — ES modules: exports, imports, barrels and `import type`
 *
 * Run it:    npm run lab -- 05 walk 1
 * Check it:  npm run typecheck
 *
 * helpers/budget.ts has named exports (SLO_TARGET, errorBudget, the type BudgetReport) and one default
 * export (formatBudget). Open it first. helpers/index.ts will become a barrel that re-exports them.
 */

// STEP 1.1 — named imports: braces, and the names must match the exports.
// TODO: import { SLO_TARGET, errorBudget } from './helpers/budget.js';
//       const checkout = errorBudget('checkout-api', 12);
//       console.log('1.1 SLO', SLO_TARGET, 'allows', checkout.allowedMinutes, 'min of downtime in 30 days');

// STEP 1.2 — a default import: no braces, and you choose the local name.
// TODO: import formatBudget from './helpers/budget.js';
//       console.log('1.2', formatBudget(checkout));

// STEP 1.3 — a type-only import: only the checker needs BudgetReport, so this line is erased.
// TODO: import type { BudgetReport } from './helpers/budget.js';
//       const reports: BudgetReport[] = [checkout, errorBudget('payments-api', 51)];
//       const overspent = reports.filter((report) => report.remainingMinutes < 0);
//       console.log('1.3 over budget:', overspent.map((report) => report.service).join(', '));

// STEP 1.4 — write the barrel in helpers/index.ts first. Then import all of it as one namespace object.
// TODO: import * as helpers from './helpers/index.js';
//       const inventory: helpers.BudgetReport = helpers.errorBudget('inventory-api', 30);
//       console.log('1.4', helpers.formatBudget(inventory));

// Keep imports at the top of the file: move each import line up there as you type it.

// TRY 1.5 — delete the word `type` from the STEP 1.3 import. Run npm run typecheck, then run this file.
// TRY 1.7 — delete `.js` from the STEP 1.1 import path. What does the checker say?

export {};
