/**
 * Session 08 · Code-along 3 — Conditional types and infer
 *
 * Run it:    npm run lab -- 08 walk 3
 * Check it:  npm run typecheck
 *
 * A conditional type is an if/else for types: T extends U ? X : Y.
 */
import {
  fetchStatus,
  type ServiceName,
  type Severity,
} from './helpers/incident.js';

// STEP 3.1 — "if S is assignable to 'critical', the type is 'page', otherwise 'ticket'".
// TODO: type RouteFor<S extends Severity> = S extends 'critical' ? 'page' : 'ticket';
//
//       const critical: RouteFor<'critical'> = 'page';
//       const minor: RouteFor<'minor'> = 'ticket';
//       console.log('3.1', critical, minor);

// TRY 3.1 — a minor incident doesn't page. Uncomment the next line:
// const wrong: RouteFor<'minor'> = 'page';

// STEP 3.2 — given a union, a conditional type runs once per member (it "distributes").
// TODO: type AnyRoute = RouteFor<Severity>; // 'page' | 'ticket'
//       type MyExclude<T, U> = T extends U ? never : T;
//       type QuietServices = MyExclude<ServiceName, 'payments-api'>;
//
//       const routes: AnyRoute[] = ['page', 'ticket'];
//       const quiet: QuietServices[] = ['checkout-api', 'inventory-api'];
//       console.log('3.2', routes, quiet);

// TRY 3.2 — add 'payments-api' to quiet.

// STEP 3.3 — infer: name a piece of the matched type and use it in the result.
// TODO: type ElementOf<T> = T extends readonly (infer E)[] ? E : never;
//
//       const fleet = ['checkout-api', 'inventory-api', 'payments-api'] as const;
//       const first: ElementOf<typeof fleet> = 'checkout-api';
//       console.log('3.3', fleet.length, 'services, first:', first);

// STEP 3.4 — the built-ins work the same way: read the types off a real async function.
//            Hover over fetchStatus first: what does it take, and what does it return?
// TODO: type StatusArgs = Parameters<typeof fetchStatus>; // [service: ServiceName, timeoutMs?: number]
//       type StatusPromise = ReturnType<typeof fetchStatus>; // Promise<HealthCheck>
//       type Status = Awaited<StatusPromise>; // HealthCheck
//
//       const args: StatusArgs = ['payments-api', 500];
//       const status: Status = await fetchStatus(...args);
//       console.log('3.4', status);

// TRY 3.4 — Parameters<> kept the parameter types. Uncomment the next line:
// const badArgs: StatusArgs = ['search-api'];

// Keeps lint quiet until you use the imports. Delete these two lines when you are done.
void fetchStatus;
export type { ServiceName, Severity };
