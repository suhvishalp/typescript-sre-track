/**
 * Session 08 · Code-along 2 — Write your own mapped types
 *
 * Run it:    npm run lab -- 08 walk 2
 * Check it:  npm run typecheck
 *
 * A mapped type is a loop over keys: { [K in SomeKeys]: SomeType }.
 */
import {
  incident,
  type Incident,
  type ServiceName,
} from './helpers/incident.js';

// STEP 2.1 — loop over keyof T, copy each property's type with T[K], add `?`. That's all Partial is.
// TODO: type MyPartial<T> = { [K in keyof T]?: T[K] };
//
//       const patch: MyPartial<Incident> = { title: 'Checkout p95 at 450 ms' };
//       console.log('2.1 patch:', patch);

// STEP 2.2 — loop over a union of literal keys instead. That's all Record is.
// TODO: type PagingFlags = { [S in ServiceName]: boolean };
//
//       const paging: PagingFlags = {
//         'checkout-api': true,
//         'inventory-api': false,
//         'payments-api': true,
//       };
//       console.log('2.2 paging:', paging);

// STEP 2.3 — modifiers: `-readonly` removes readonly, `-?` removes optional, `| null` changes the value type.
// TODO: type Mutable<T> = { -readonly [K in keyof T]: T[K] };
//       type Nullable<T> = { [K in keyof T]: T[K] | null };
//       type MyRequired<T> = { [K in keyof T]-?: T[K] };
//
//       const copy: Mutable<Incident> = { ...incident };
//       copy.id = 'INC-1002'; // allowed: Mutable removed readonly
//       console.log('2.3 copy id:', copy.id, '| original id:', incident.id);
//
//       const form: Nullable<Pick<Incident, 'title' | 'assignee'>> = {
//         title: 'Inventory sync stuck',
//         assignee: null,
//       };
//       console.log('2.3 form:', form);
//
//       const owner: MyRequired<Pick<Incident, 'assignee'>> = { assignee: 'sam' };
//       console.log('2.3 owner:', owner.assignee.toUpperCase());

// TRY 2.3 — the original Incident still has readonly. Uncomment the next line:
// incident.id = 'INC-1002';

// STEP 2.4 — key remapping: `as` gives each key a new name, here built with a template literal.
// TODO: type Getters<T> = {
//         [K in keyof T & string as `get${Capitalize<K>}`]: () => T[K];
//       };
//
//       interface ServiceConfig {
//         name: ServiceName;
//         sloMs: number;
//         replicas: number;
//       }
//
//       function gettersFor(config: ServiceConfig): Getters<ServiceConfig> {
//         return {
//           getName: () => config.name,
//           getSloMs: () => config.sloMs,
//           getReplicas: () => config.replicas,
//         };
//       }
//
//       const checkout = gettersFor({ name: 'checkout-api', sloMs: 300, replicas: 6 });
//       console.log('2.4', checkout.getName(), checkout.getSloMs(), 'ms');

// TRY 2.4 — delete the getReplicas line in gettersFor (then put it back). Then uncomment the next line:
// checkout.getTeam();

// Keeps lint quiet until you use the imports. Delete these two lines when you are done.
void incident;
export type { Incident, ServiceName };
