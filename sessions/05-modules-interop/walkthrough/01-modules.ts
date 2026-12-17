/**
 * Session 05 · Code-along 1 — ES modules: exports, imports, barrels and `import type` (trainer's finished version)
 *
 * Run it:    npm run lab -- 05 walk 1
 * Check it:  npm run typecheck
 *
 * helpers/budget.ts has named exports (SLO_TARGET, errorBudget, the type BudgetReport) and one default
 * export (formatBudget). helpers/index.ts is a barrel that re-exports them.
 */

// STEP 1.1 — named imports: braces, and the names must match the exports.
import { SLO_TARGET, errorBudget } from './helpers/budget.js';
// STEP 1.2 — a default import: no braces, and you choose the local name.
import formatBudget from './helpers/budget.js';
// STEP 1.3 — a type-only import: only the checker needs BudgetReport, so this line is erased.
import type { BudgetReport } from './helpers/budget.js';
// STEP 1.4 — a namespace import from the barrel: every export of helpers/index.ts as one object.
import * as helpers from './helpers/index.js';

const checkout = errorBudget('checkout-api', 12);
console.log(
  '1.1 SLO',
  SLO_TARGET,
  'allows',
  checkout.allowedMinutes,
  'min of downtime in 30 days',
);

console.log('1.2', formatBudget(checkout));

const reports: BudgetReport[] = [checkout, errorBudget('payments-api', 51)];
const overspent = reports.filter((report) => report.remainingMinutes < 0);
console.log(
  '1.3 over budget:',
  overspent.map((report) => report.service).join(', '),
);

const inventory: helpers.BudgetReport = helpers.errorBudget(
  'inventory-api',
  30,
);
console.log('1.4', helpers.formatBudget(inventory));

// TRY 1.5 — delete the word `type` from the STEP 1.3 import. Run npm run typecheck, then run this file.
// TRY 1.7 — delete `.js` from the STEP 1.1 import path. What does the checker say?
