/**
 * Session 03 · Code-along 4 — Type aliases vs interfaces
 *
 * Run it:    npm run lab -- 03 walk 4
 * Check it:  npm run typecheck
 */

// STEP 4.1 — the same object shape, written both ways.
// TODO: type ProbeAlias = { service: string; latencyMs: number };
//       interface ProbeInterface {
//         service: string;
//         latencyMs: number;
//       }
//
//       const fromAlias: ProbeAlias = { service: 'checkout-api', latencyMs: 123 };
//       const fromInterface: ProbeInterface = fromAlias; // same shape, so interchangeable
//       console.log('4.1', fromInterface.service, fromInterface.latencyMs);

// STEP 4.2 — extending: `extends` for interfaces, `&` (intersection) for aliases.
// TODO: interface TimedProbe extends ProbeInterface {
//         checkedAt: string;
//       }
//       type TimedProbeAlias = ProbeAlias & { checkedAt: string };
//
//       const timed: TimedProbe = {
//         service: 'inventory-api',
//         latencyMs: 412,
//         checkedAt: '2026-12-16T09:00:00.000Z',
//       };
//       const timedToo: TimedProbeAlias = timed;
//       console.log('4.2', timedToo.service, timedToo.checkedAt);

// STEP 4.3 — conflicts: extends reports them at once; & quietly produces `never`.
// TRY 4.3a — extends checks the new member against the old one:
// interface SlowProbe extends ProbeInterface {
//   latencyMs: string;
// }

// TODO: type Conflicted = ProbeAlias & { latencyMs: string }; // latencyMs is now string & number = never
//       // Hover over latencyOf: it returns never. No error until you build a value:
//       const latencyOf = (probe: Conflicted) => probe.latencyMs;
//       console.log('4.3 Conflicted compiles; latencyOf is a', typeof latencyOf);

// TRY 4.3b — no value can have a never property:
// const broken: Conflicted = { service: 'checkout-api', latencyMs: 123 };

// STEP 4.4 — declaration merging: two interfaces with the same name become one.
// TODO: interface Runbook {
//         url: string;
//       }
//       interface Runbook {
//         owner: string;
//       }
//       const runbook: Runbook = {
//         url: 'https://runbooks.example.com/checkout-latency',
//         owner: 'payments-core',
//       };
//       console.log('4.4', runbook.owner, runbook.url);

// TRY 4.4 — aliases cannot be reopened:
// type Escalation = { team: string };
// type Escalation = { pager: string };

// STEP 4.5 — only aliases can name unions, tuples and function types.
// TODO: type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
//       type LatencySample = [service: ServiceName, latencyMs: number];
//       type Classifier = (latencyMs: number) => 'ok' | 'slow';
//
//       const samples: LatencySample[] = [
//         ['checkout-api', 123],
//         ['inventory-api', 412],
//       ];
//       const classify: Classifier = (latencyMs) => (latencyMs > 300 ? 'slow' : 'ok');
//       for (const [service, latencyMs] of samples) {
//         console.log('4.5', service, classify(latencyMs));
//       }

export {};
