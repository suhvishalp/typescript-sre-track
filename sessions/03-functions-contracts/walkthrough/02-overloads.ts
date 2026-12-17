/**
 * Session 03 · Code-along 2 — Function overloads
 *
 * Run it:    npm run lab -- 03 walk 2
 * Check it:  npm run typecheck
 */

type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';

interface Service {
  name: ServiceName;
  team: string;
  sloMs: number;
}

const fleet: Service[] = [
  { name: 'checkout-api', team: 'payments-core', sloMs: 300 },
  { name: 'inventory-api', team: 'catalogue', sloMs: 300 },
  { name: 'payments-api', team: 'payments-core', sloMs: 250 },
];

type Predicate = (service: Service) => boolean;

// STEP 2.1 — one signature with a union parameter gives callers a union result.
// Already written: read it, then hover over `loose`. What type did the caller get?
function findServiceLoose(
  query: ServiceName | Predicate,
): Service | Service[] | undefined {
  if (typeof query === 'string') {
    return fleet.find((service) => service.name === query);
  }
  return fleet.filter(query);
}
const loose = findServiceLoose('checkout-api');
console.log('2.1 loose result is an array?', Array.isArray(loose));

// TRY 2.1 — the caller knows it asked by name, but the checker does not:
// console.log(loose?.team);

// STEP 2.2 — overloads: one signature per way of calling, then one implementation.
// TODO: function findService(name: ServiceName): Service | undefined;
//       function findService(predicate: Predicate): Service[];
//       function findService(
//         query: ServiceName | Predicate,
//       ): Service | Service[] | undefined {
//         (copy the body of findServiceLoose)
//       }
//
//       const checkout = findService('checkout-api'); // hover: Service | undefined
//       const strictSlo = findService((service) => service.sloMs < 300); // hover: Service[]
//       console.log('2.2 checkout team:', checkout?.team);
//       console.log('2.2 strict SLO:', strictSlo.map((service) => service.name));

// TRY 2.3 — no overload accepts a number:
// findService(42);

// TRY 2.4 — the implementation signature is hidden: "name OR predicate" matches neither overload:
// const lookup = (query: ServiceName | Predicate) => findService(query);

// STEP 2.5 — when the return type does not depend on the input, skip overloads.
// An optional parameter (or a union) is simpler and reads better.
// TODO: function sloFor(service: ServiceName, warmupMs = 0): number {
//         return (findService(service)?.sloMs ?? 300) + warmupMs;
//       }
//       console.log('2.5 SLO', sloFor('payments-api'), sloFor('payments-api', 50));

export {};
