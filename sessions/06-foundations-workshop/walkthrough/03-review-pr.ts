/**
 * Session 06 · Code-along 3 — Peer review  (trainer's finished version)
 *
 * Run it:    npm run lab -- 06 walk 3
 * Check it:  npm run typecheck
 *
 * Pull request #482 "Add incident triage" after review. Each REVIEW comment is a finding from the
 * checklist in NOTES.md section 5, and the code under it is the fix.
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
  openedAt: string;
}

// REVIEW (unvalidated input): Number('15m') is NaN, and `minutes > NaN` is always false, so we would
// never page. → Check the number and fail loudly with a message that says what to fix.
function readPageAfterMin(raw: string | undefined): number {
  const value = Number(raw ?? '15');
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`PAGE_AFTER_MIN must be a positive number, got '${raw}'`);
  }
  return value;
}
const PAGE_AFTER_MIN = readPageAfterMin(process.env.PAGE_AFTER_MIN);

// REVIEW (wide types + `!`): the array's service was `string`, so a typo compiled, and find() could
// miss, which the `!` hid. → A table checked with satisfies: every service must have an owner.
const owners = {
  'checkout-api': 'payments-core',
  'inventory-api': 'catalogue',
  'payments-api': 'payments-core',
} satisfies Record<ServiceName, string>;

// REVIEW (any + as): parseIncident returned `any` and the caller asserted `as Incident`, so a payload
// with an unknown service or status flowed through unchecked. → unknown + a type guard.
function isServiceName(value: unknown): value is ServiceName {
  return (
    value === 'checkout-api' ||
    value === 'inventory-api' ||
    value === 'payments-api'
  );
}

function isSeverity(value: unknown): value is Severity {
  return value === 'critical' || value === 'major' || value === 'minor';
}

function isStatus(value: unknown): value is IncidentStatus {
  return (
    typeof value === 'string' &&
    ['open', 'acknowledged', 'mitigated', 'resolved'].includes(value)
  );
}

function isIncident(value: unknown): value is Incident {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'service' in value &&
    isServiceName(value.service) &&
    'title' in value &&
    typeof value.title === 'string' &&
    'severity' in value &&
    isSeverity(value.severity) &&
    'status' in value &&
    isStatus(value.status) &&
    'openedAt' in value &&
    typeof value.openedAt === 'string'
  );
}

// REVIEW (non-exhaustive switch): `default` answered 'nothing to do' for 'mitigated', and would
// swallow any status added later. → One case per status, and a never check.
function triage(incident: Incident, minutesOpen: number): string {
  switch (incident.status) {
    case 'open':
      return minutesOpen > PAGE_AFTER_MIN ? 'page the on-call' : 'wait';
    case 'acknowledged':
      return 'check progress with the assignee';
    case 'mitigated':
      return 'confirm the fix, then resolve';
    case 'resolved':
      return 'nothing to do';
    default: {
      const unhandled: never = incident.status;
      return unhandled;
    }
  }
}

// REVIEW (@ts-ignore): it hid a string passed where a number belongs (minutes.toFixed(0)). It only
// worked because JavaScript compares '42' > 15 as numbers. → Remove it and pass the number.
function triageReport(json: string, now: string): string {
  const parsed: unknown = JSON.parse(json);
  if (!isIncident(parsed)) return `rejected: not a valid incident: ${json}`;
  const minutes = (Date.parse(now) - Date.parse(parsed.openedAt)) / 60_000;
  return `${parsed.id} → ${owners[parsed.service]}: ${triage(parsed, minutes)}`;
}

const NOW = '2026-12-16T09:42:00.000Z';
const payloads = [
  '{"id":"INC-1001","service":"checkout-api","title":"5xx spike","severity":"critical","status":"open","openedAt":"2026-12-16T09:00:00.000Z"}',
  '{"id":"INC-1002","service":"payments-api","title":"slow refunds","severity":"minor","status":"mitigated","openedAt":"2026-12-16T08:10:00.000Z"}',
  '{"id":"INC-1003","service":"search-api","status":"open","openedAt":"2026-12-16T09:30:00.000Z"}',
];
for (const payload of payloads) console.log('3', triageReport(payload, NOW));
