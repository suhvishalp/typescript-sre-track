/**
 * Session 09 · Code-along 1 — Access modifiers, readonly, and private vs #private  (trainer's finished version)
 *
 * Run it:    npm run lab -- 09 walk 1
 * Check it:  npm run typecheck
 * Emit it:   npx tsc sessions/09-classes-architecture/walkthrough/01-access-modifiers.ts --outDir dist/emit --module nodenext --target es2022
 */

type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';

// STEP 1.1 — modifiers say who may touch each member.
// STEP 1.4 — parameter properties: `readonly service: ServiceName` in the constructor
//            declares the field AND assigns it. One line instead of three.
class ErrorBudget {
  private failed = 0; // TypeScript private: checked by tsc, a normal property at runtime
  #total = 0; // JavaScript #private: enforced by the runtime itself

  constructor(
    readonly service: ServiceName,
    readonly sloTarget: number,
  ) {}

  record(ok: boolean): void {
    this.#total += 1;
    if (!ok) this.failed += 1;
  }

  /** Share of the error budget still left, from 1 (untouched) down to 0 (spent) or below. */
  remaining(): number {
    const allowedFailures = this.#total * (1 - this.sloTarget);
    return allowedFailures === 0 ? 1 : 1 - this.failed / allowedFailures;
  }
}

const budget = new ErrorBudget('checkout-api', 0.999);
for (let i = 0; i < 2000; i += 1) budget.record(i !== 7); // one failure in 2000 requests
console.log(
  '1.1',
  budget.service,
  'budget left:',
  `${(budget.remaining() * 100).toFixed(1)}%`,
);

// STEP 1.2 — each TRY line is a compile error. Uncomment one, run npm run typecheck, comment it back.
// TRY 1.2a — TypeScript private:
// budget.failed = 0;
// TRY 1.2b — readonly:
// budget.service = 'payments-api';
// TRY 1.2c — JavaScript #private (checker only: the file will not even run with this line in it):
// console.log(budget.#total);

// STEP 1.3 — what is left at runtime?
console.log('1.3 keys:', Object.keys(budget));
console.log('1.3 JSON:', JSON.stringify(budget));
console.log('1.3 bracket access is allowed:', budget['failed']);
