/**
 * Session 03 · Code-along 3 — Object types, optional fields and readonly
 *
 * Run it:    npm run lab -- 03 walk 3
 * Check it:  npm run typecheck
 */

// STEP 3.1 — an inline object type: fine once, awkward when repeated.
// TODO: function describe(check: { service: string; latencyMs: number }): string {
//         return `${check.service} answered in ${check.latencyMs} ms`;
//       }
//       console.log('3.1', describe({ service: 'checkout-api', latencyMs: 123 }));

// STEP 3.2 — a named object type with an optional field.
// TODO: interface HealthCheck {
//         service: string;
//         status: number; // 0 = no response
//         latencyMs: number;
//         region?: string; // optional: may be missing
//       }
// Then annotate the two objects below: const eu: HealthCheck = …, const noRegion: HealthCheck = …
const eu = {
  service: 'inventory-api',
  status: 200,
  latencyMs: 412,
  region: 'eu-west-1',
};
const noRegion = {
  service: 'payments-api',
  status: 503,
  latencyMs: 87,
};
// TODO: for (const check of [eu, noRegion]) {
//         console.log('3.2', check.service, check.region?.toUpperCase() ?? '(no region)');
//       }

// TRY 3.2 — an optional field may be undefined:
// console.log(noRegion.region.toUpperCase());

// STEP 3.3 — readonly: the checker refuses writes after creation.
// TODO: interface Incident {
//         readonly id: string;
//         title: string;
//         readonly tags: readonly string[];
//         readonly owner: { name: string };
//       }
// Then annotate the object below (const incident: Incident = …) and type the lines after it.
const incident = {
  id: 'INC-1001',
  title: 'Checkout p95 above 300 ms',
  tags: ['latency'],
  owner: { name: 'dana' },
};
// TODO: incident.title = 'Checkout p95 above 300 ms (eu-west-1)'; // allowed: not readonly

// TRY 3.3a — a readonly property can't be assigned:
// incident.id = 'INC-2000';

// TRY 3.3b — a readonly array has no push, pop or splice:
// incident.tags.push('p95');

// TRY 3.3c — the owner property is readonly, so it can't point to a new object:
// incident.owner = { name: 'lee' };

// readonly is shallow: the owner object itself is still writable.
// TODO: incident.owner.name = 'lee';
//       console.log('3.3', incident.id, incident.owner.name, incident.tags);
//
//       // To "change" a readonly field, build a new object with spread.
//       const retagged: Incident = { ...incident, tags: [...incident.tags, 'p95'] };
//       console.log('3.3', retagged.tags, 'original still', incident.tags);

// STEP 3.4 — excess property checks: a fresh object literal must not carry unknown keys.
// TRY 3.4 — a typo in a literal is caught:
// const typo: HealthCheck = { service: 'checkout-api', status: 200, latencyMS: 123 };

// The same extra key is allowed when the object is not a fresh literal:
// TODO: const scraped = {
//         service: 'checkout-api',
//         status: 200,
//         latencyMs: 123,
//         scrapedBy: 'prober-2',
//       };
//       const accepted: HealthCheck = scraped;
//       console.log('3.4 accepted', accepted.service, 'runtime keys:', Object.keys(accepted));

// Keeps lint quiet until you use these objects. Delete this line when you have typed steps 3.2 and 3.3.
void [eu, noRegion, incident];
