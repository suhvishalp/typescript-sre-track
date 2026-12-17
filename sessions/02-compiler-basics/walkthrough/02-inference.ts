/**
 * Session 02 · Code-along 2 — Inference, primitives, arrays and tuples
 *
 * Run it:    npm run lab -- 02 walk 2
 * Check it:  npm run typecheck
 *
 * Hover every name you declare. The tooltip shows what the checker inferred.
 */

// STEP 2.1 — primitives and inference. No annotations: TypeScript works the types out.
// TODO: const service = 'checkout-api';   // hover it
//       let current = 'checkout-api';      // hover it: why is it different?
//       const latencyMs = 412;
//       let budgetMs = 300;
//       const slow = latencyMs > budgetMs;
//       current = 'inventory-api';
//       budgetMs = 250;
//       console.log('2.1', service, current, latencyMs, budgetMs, slow);

// TRY 2.1 — uncomment: what does the checker say? (TS2322)
// budgetMs = '300ms';

// STEP 2.2 — arrays. The element type is inferred from the values.
// TODO: const latencies = [123, 48, 287];   // hover: number[]
//       const statuses = [200, '503'];      // hover: (string | number)[]
//       const services: string[] = [];      // an empty array needs an annotation
//       services.push(service, current);
//       console.log('2.2', latencies.length, statuses.length, services);

// TRY 2.2 — uncomment: push a string into number[]. (TS2345)
// latencies.push('fast');

// STEP 2.3 — tuples: a fixed length, a type for each position.
// TODO: type Sample = [service: string, latencyMs: number];
//       const slowest: Sample = ['payments-api', 2003];
//       const [slowService, slowMs] = slowest;
//       const samples: Sample[] = [
//         ['checkout-api', 123],
//         ['inventory-api', 48],
//       ];
//       for (const [name, ms] of samples) console.log('2.3', name, ms);
//       console.log('2.3 slowest', slowService, slowMs);

// TRY 2.3 — uncomment each: the wrong order (TS2322), a third element (TS2493).
// const backwards: Sample = [2003, 'payments-api'];
// console.log(slowest[2]);
// Without an annotation an array literal is an array, not a tuple. Hover `pair`:
// const pair = ['payments-api', 2003];

// STEP 2.4 — readonly tuples and `as const`: values that must not change.
// TODO: const fleet = ['checkout-api', 'inventory-api', 'payments-api'] as const;
//       const sloTarget: readonly [availability: number, p95Ms: number] = [99.9, 300];
//       console.log('2.4', fleet.length, 'services, SLO', sloTarget[0], sloTarget[1]);

// TRY 2.4 — uncomment each: try to change them. (TS2339, TS2540)
// fleet.push('search-api');
// sloTarget[1] = 500;

export {};
