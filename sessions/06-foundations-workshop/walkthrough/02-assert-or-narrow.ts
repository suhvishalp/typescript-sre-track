/**
 * Session 06 · Code-along 2 — Type assertions vs safe narrowing
 *
 * Run it:    npm run lab -- 06 walk 2
 * Check it:  npm run typecheck
 *
 * An assertion (`as`, `!`) tells the checker what to believe. Narrowing proves it with a runtime check.
 */

type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
type Severity = 'critical' | 'major' | 'minor';

interface SloConfig {
  service: ServiceName;
  objective: number; // percent, e.g. 99.9
  windowDays: number;
}

function allowedMinutes(config: SloConfig): number {
  return (config.windowDays * 24 * 60 * (100 - config.objective)) / 100;
}

// Two config files. Someone hand-edited the second one: 'target' instead of 'objective'.
const goodFile = '{"service":"checkout-api","objective":99.9,"windowDays":30}';
const badFile = '{"service":"payments-api","target":99.9,"windowDays":30}';

// STEP 2.1 — an assertion: run the file. What does the checker believe? What is true?
const asserted = JSON.parse(badFile) as SloConfig;
console.log(
  '2.1 asserted:',
  asserted.service,
  allowedMinutes(asserted).toFixed(1),
  'min',
);

// STEP 2.2 — narrowing: a type guard checks the value at runtime, then the checker trusts the check.
// TODO: function isServiceName(value: unknown): value is ServiceName {
//         return value === 'checkout-api' || value === 'inventory-api' || value === 'payments-api';
//       }
//       function isSloConfig(value: unknown): value is SloConfig {
//         return (
//           typeof value === 'object' && value !== null &&
//           'service' in value && isServiceName(value.service) &&
//           'objective' in value && typeof value.objective === 'number' &&
//           'windowDays' in value && typeof value.windowDays === 'number'
//         );
//       }
//       for (const file of [goodFile, badFile]) {
//         const parsed: unknown = JSON.parse(file);
//         if (isSloConfig(parsed)) {
//           console.log('2.2 ok:', parsed.service, allowedMinutes(parsed).toFixed(1), 'min');
//         } else {
//           console.log('2.2 rejected:', file);
//         }
//       }
void goodFile; // Keeps lint quiet until step 2.2 uses goodFile. Delete this line then.

// STEP 2.3 — the non-null assertion `!` vs a real check.
const owners = [
  { service: 'checkout-api', team: 'payments-core' },
  { service: 'inventory-api', team: 'catalogue' },
];

function ownerOf(service: ServiceName): string {
  return owners.find((owner) => owner.service === service)!.team;
}

try {
  console.log('2.3 with !:', ownerOf('payments-api'));
} catch (error) {
  console.log('2.3 with !:', error instanceof Error ? error.message : error);
}
// TODO: function ownerOrNobody(service: ServiceName): string {
//         const owner = owners.find((candidate) => candidate.service === service);
//         return owner === undefined ? 'nobody (page the incident commander)' : owner.team;
//       }
//       console.log('2.3 checked:', ownerOrNobody('payments-api'));

// STEP 2.4 — satisfies: check a lookup table against a type, but keep the precise type of each value.
type Response = { pageWithinMin: number } | 'ticket';

// TODO: change `as` to `satisfies` and read the error. Add the missing entry: minor: 'ticket',
//       then add: console.log('2.4 critical pages within', responsePolicy.critical.pageWithinMin, 'min');
const responsePolicy = {
  critical: { pageWithinMin: 5 },
  major: { pageWithinMin: 30 },
} as Record<Severity, Response>;

console.log('2.4 minor:', responsePolicy.minor);

// TRY 2.5 — annotate instead: const responsePolicy: Record<Severity, Response> = { ... }
//           Now `responsePolicy.critical.pageWithinMin` is an error. Why?
// TRY 2.6 — a conversion the checker refuses, and the double assertion that forces it:
// const port = '8080' as number;
// const forced = '8080' as unknown as number;
