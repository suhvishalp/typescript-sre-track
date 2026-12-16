/**
 * Module 06 · Code-along 3 — Idempotency keys make retries safe
 *
 * Run it:    npm run lab -- 06 walk 3
 * Check it:  npm run typecheck
 *
 * TRY lines are experiments: uncomment one, observe, then comment it out again.
 */

type Charge = { id: string; orderId: string; amountCents: number };
type ChargeRequest = { orderId: string; amountCents: number };

// A fake payments-api. The FIRST response is lost after the charge was made: the classic timeout.
function createPaymentsApi() {
  const charges: Charge[] = [];
  const byKey = new Map<string, Charge>();
  let loseNextResponse = true;
  return {
    charges,
    async charge(
      request: ChargeRequest,
      idempotencyKey?: string,
    ): Promise<Charge> {
      const seen =
        idempotencyKey === undefined ? undefined : byKey.get(idempotencyKey);
      if (seen) return seen;
      const charge = { id: `ch_${charges.length + 1}`, ...request };
      charges.push(charge);
      if (idempotencyKey !== undefined) byKey.set(idempotencyKey, charge);
      if (loseNextResponse) {
        loseNextResponse = false;
        throw new Error('ETIMEDOUT: response lost');
      }
      return charge;
    },
  };
}

async function withOneRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    console.log('    attempt 1 failed:', String(error), '-> retrying');
    return fn();
  }
}

const order: ChargeRequest = { orderId: 'ord-7f3a', amountCents: 4_999 };

// STEP 3.1 — The problem: retrying a POST without a key charges the customer twice.
// TODO: `const naive = createPaymentsApi()`. await withOneRetry(() => naive.charge(order)).
//       Log '3.1 no key:      charges =', naive.charges.length.

// STEP 3.2 — One key per OPERATION, reused by every attempt. The server dedupes.
// TODO: add `import { randomUUID } from 'node:crypto';` at the top of the file.
//       `const safe = createPaymentsApi()` and `const key = randomUUID()` (outside the retry!).
//       `const result = await withOneRetry(() => safe.charge(order, key))`.
//       Log '3.2 same key:    charges =', safe.charges.length, 'returned', result.id.

// TRY 3.2 — a request without an amount. What does the checker say?
// await safe.charge({ orderId: 'ord-7f3a' }, key);

// STEP 3.3 — The bug to spot in review: a new key per ATTEMPT is no key at all.
// TODO: `const buggy = createPaymentsApi()`.
//       await withOneRetry(() => buggy.charge(order, randomUUID())).
//       Log '3.3 key/attempt: charges =', buggy.charges.length.

// STEP 3.4 — Which HTTP methods are safe to retry as-is?
// TODO: `const methods: Record<string, boolean>` = GET, HEAD, PUT, DELETE true; POST, PATCH false.
//       For each [method, idempotent] of Object.entries(methods) log '3.4', method.padEnd(6),
//       and 'retry freely' or 'retry only with an idempotency key'.

export { createPaymentsApi, withOneRetry, order };
