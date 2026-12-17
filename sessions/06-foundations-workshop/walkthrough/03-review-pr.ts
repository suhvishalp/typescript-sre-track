/**
 * Session 06 · Code-along 3 — Peer review
 *
 * Run it:    npm run lab -- 06 walk 3
 * Check it:  npm run typecheck   (it passes: CI is green)
 *
 * Pull request #482 "Add incident triage" from a teammate. tsc, lint and the run below all pass.
 *
 * STEP 3.1 — in pairs (4 minutes): review this file against the checklist in NOTES.md section 5.
 *            Above each problem, write a comment:  // REVIEW: <what is risky> → <what to do instead>
 * STEP 3.2 — with the trainer: fix the three most dangerous findings.
 *            Remove the @ts-ignore (and its eslint comment); add a never check to the switch;
 *            replace the owners array and its `!` with a typed lookup table.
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

// Minutes an open incident may wait before we page. From the environment, default 15.
const PAGE_AFTER_MIN = Number(process.env.PAGE_AFTER_MIN ?? '15');

const owners = [
  { service: 'checkout-api', team: 'payments-core' },
  { service: 'inventory-api', team: 'catalogue' },
  { service: 'payments-api', team: 'payments-core' },
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseIncident(json: string): any {
  return JSON.parse(json);
}

function triage(incident: Incident, minutesOpen: number): string {
  switch (incident.status) {
    case 'open':
      return minutesOpen > PAGE_AFTER_MIN ? 'page the on-call' : 'wait';
    case 'acknowledged':
      return 'check progress with the assignee';
    default:
      return 'nothing to do';
  }
}

function triageReport(json: string, now: string): string {
  const incident = parseIncident(json) as Incident;
  const owner = owners.find((o) => o.service === incident.service)!;
  const minutes = (Date.parse(now) - Date.parse(incident.openedAt)) / 60_000;
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore -- works fine
  return `${incident.id} → ${owner.team}: ${triage(incident, minutes.toFixed(0))}`;
}

const NOW = '2026-12-16T09:42:00.000Z';
const payloads = [
  '{"id":"INC-1001","service":"checkout-api","title":"5xx spike","severity":"critical","status":"open","openedAt":"2026-12-16T09:00:00.000Z"}',
  '{"id":"INC-1002","service":"payments-api","title":"slow refunds","severity":"minor","status":"mitigated","openedAt":"2026-12-16T08:10:00.000Z"}',
];
for (const payload of payloads) console.log('3', triageReport(payload, NOW));

// TRY 3.3 — the payloads CI never tried. Add them to the list one at a time. What happens?
// '{"id":"INC-1003","service":"search-api","status":"open","openedAt":"2026-12-16T09:30:00.000Z"}'
// '{"id":"INC-1004","service":"checkout-api","status":"opened","openedAt":"2026-12-16T09:30:00.000Z"}'
