// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
/**
 * Session 06 · Code-along 1 — Error clinic
 *
 * Run it:    npm run lab -- 06 walk 1
 * Check it:  npm run typecheck
 *
 * Realistic code from an on-call toolkit. The checker reports six errors in five places, and two
 * more are hiding behind them.
 * The two lines at the very top switch the checker OFF for this file.
 *
 * STEP 1.0 — run it first: npm run lab -- 06 walk 1. tsx runs it. Is the output right?
 *            Then delete the two lines at the top and run npm run typecheck.
 * For each error below: read the first line (what failed), then the last line (why), then fix it.
 * Run npm run typecheck after every fix: a fix can reveal a new error.
 */

type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
type Severity = 'critical' | 'major' | 'minor';
type IncidentStatus = 'open' | 'acknowledged' | 'mitigated' | 'resolved';

interface Incident {
  readonly id: string;
  service: ServiceName;
  title: string;
  severity: Severity;
  status: IncidentStatus;
}

type Probe =
  | { ok: true; service: ServiceName; latencyMs: number }
  | { ok: false; service: ServiceName; error: string };

function summary(incident: Incident): string {
  return `${incident.id} ${incident.severity} ${incident.service}: ${incident.title}`;
}

// STEP 1.1 — a long error: read the first line (what failed), then the last line (why).
// TODO: fix it where the value is created: annotate it, const draft: Incident = { ... }
const draft = {
  id: 'INC-1001',
  service: 'checkout-api',
  title: 'p95 latency over 300 ms',
  severity: 'major',
  status: 'open',
};
console.log('1.1', summary(draft));

// STEP 1.2 — readonly.
// TODO: don't change the id; make a new incident instead:
//       const followUp: Incident = { ...draft, id: 'INC-1002', severity: 'minor' };
draft.id = 'INC-1002';
draft.severity = 'minor';
console.log('1.2', summary(draft));

// STEP 1.3 — an error hiding behind `any`.
// TODO: give `line` a type (string). Then fix the error that appears next:
//       function latencyOf(line: string): number | undefined {
//         const field = line.split(' ')[5];
//         return field === undefined ? undefined : Number(field.replace('ms', ''));
//       }
// field 5 of '2026-12-16T09:00:01.120Z checkout-api GET /cart 200 123ms req-7f3a' is '123ms'
function latencyOf(line) {
  return Number(line.split(' ')[5].replace('ms', ''));
}
console.log(
  '1.3',
  latencyOf(
    '2026-12-16T09:00:01.120Z checkout-api GET /cart 200 123ms req-7f3a',
  ),
  latencyOf('garbage'),
);

// STEP 1.4 — a property that exists on only one member of a union.
// TODO: narrow first: if (probe.ok && probe.latencyMs > slowest) slowest = probe.latencyMs;
function slowestMs(probes: readonly Probe[]): number {
  let slowest = 0;
  for (const probe of probes) {
    if (probe.latencyMs > slowest) slowest = probe.latencyMs;
  }
  return slowest;
}
console.log(
  '1.4 slowest:',
  slowestMs([
    { ok: true, service: 'checkout-api', latencyMs: 123 },
    { ok: false, service: 'payments-api', error: 'connect ECONNREFUSED' },
    { ok: true, service: 'inventory-api', latencyMs: 412 },
  ]),
);

// STEP 1.5 — the never check names the case you forgot.
// TODO: read the error, then add the missing case:
//       case 'acknowledged':
//         return 'mitigate it';
function nextAction(status: IncidentStatus): string {
  switch (status) {
    case 'open':
      return 'acknowledge it';
    case 'mitigated':
      return 'confirm the fix, then resolve';
    case 'resolved':
      return 'write the postmortem';
    default: {
      const unhandled: never = status;
      return unhandled;
    }
  }
}
console.log('1.5', nextAction('acknowledged'));

// TRY 1.6 — silence the step 1.1 error the wrong way. What does the checker say now? Is it right?
// const quiet = { id: 'INC-1003', service: 'chekout-api', title: 't', severity: 'major', status: 'open' };
// console.log('1.6', summary(quiet as Incident));
