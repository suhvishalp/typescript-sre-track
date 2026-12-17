/**
 * Session 08 · Code-along 4 — Template literal types
 *
 * Run it:    npm run lab -- 08 walk 4
 * Check it:  npm run typecheck
 *
 * The same backtick syntax as JavaScript template strings, but for types.
 */
import type { ServiceName } from './helpers/incident.js';

// STEP 4.1 — combine unions into string patterns: every combination is generated.
// TODO: type CheckEvent = `${ServiceName}.${'up' | 'down'}`;
//
//       const event: CheckEvent = 'payments-api.down';
//       console.log('4.1 event:', event);

// TRY 4.1 — a one-letter typo. Uncomment the next line:
// const typo: CheckEvent = 'payment-api.down';

// STEP 4.2 — `string` inside a pattern: any text there, but the prefix and suffix are checked.
// TODO: type MetricName = `opsctl_${string}_total`;
//
//       function counter(name: MetricName, value: number): string {
//         return `${name} ${value}`;
//       }
//       console.log('4.2', counter('opsctl_incidents_opened_total', 3));

// TRY 4.2 — a metric name without the prefix and suffix. Uncomment the next line:
// counter('incidents_opened', 3);

// STEP 4.3 — built-in string helpers: Uppercase, Lowercase, Capitalize, Uncapitalize.
// TODO: type EnvVar = `OPSCTL_${Uppercase<'slo_ms' | 'warmup_ms'>}`;
//
//       const envVars: EnvVar[] = ['OPSCTL_SLO_MS', 'OPSCTL_WARMUP_MS'];
//       console.log('4.3', envVars.join(' '));

// STEP 4.4 — infer inside a pattern: take a string type apart.
// TODO: type ServiceOf<E> = E extends `${infer S}.${string}` ? S : never;
//
//       function serviceOf<E extends CheckEvent>(name: E): ServiceOf<E> {
//         return name.slice(0, name.indexOf('.')) as ServiceOf<E>;
//       }
//
//       const affected = serviceOf('inventory-api.up'); // hover: 'inventory-api'
//       console.log('4.4 affected:', affected);

// Keeps lint quiet until you use the import. Delete this line when you are done.
export type { ServiceName };
