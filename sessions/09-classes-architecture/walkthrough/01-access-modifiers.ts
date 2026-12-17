/**
 * Session 09 · Code-along 1 — Access modifiers, readonly, and private vs #private
 *
 * Run it:    npm run lab -- 09 walk 1
 * Check it:  npm run typecheck
 * Emit it:   npx tsc sessions/09-classes-architecture/walkthrough/01-access-modifiers.ts --outDir dist/emit --module nodenext --target es2022
 *
 * The class below works, but every member is public: any code anywhere can change anything.
 */

type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';

class ErrorBudget {
  // STEP 1.1 — add modifiers: service and sloTarget become `readonly`; failed and total become `private`.
  // TODO: readonly service: ServiceName;
  //       readonly sloTarget: number;
  //       private failed = 0;
  //       private total = 0;
  service: ServiceName;
  sloTarget: number;
  failed = 0;
  total = 0;
  // STEP 1.3 — change `private total` to `#total` (JavaScript's own private field),
  //            and change both uses of `this.total` below to `this.#total`.

  // STEP 1.4 — parameter properties: delete the service and sloTarget field lines above, and
  //            replace this constructor with one that declares and assigns them in one go:
  // TODO: constructor(
  //         readonly service: ServiceName,
  //         readonly sloTarget: number,
  //       ) {}
  constructor(service: ServiceName, sloTarget: number) {
    this.service = service;
    this.sloTarget = sloTarget;
  }

  record(ok: boolean): void {
    this.total += 1;
    if (!ok) this.failed += 1;
  }

  /** Share of the error budget still left, from 1 (untouched) down to 0 (spent) or below. */
  remaining(): number {
    const allowedFailures = this.total * (1 - this.sloTarget);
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
// TRY 1.2c — JavaScript #private (after step 1.3; checker only: the file will not even run with this line in it):
// console.log(budget.#total);

// STEP 1.3 — what is left at runtime? Run before and after you change `total` to `#total`.
console.log('1.3 keys:', Object.keys(budget));
console.log('1.3 JSON:', JSON.stringify(budget));
console.log('1.3 bracket access is allowed:', budget['failed']);
