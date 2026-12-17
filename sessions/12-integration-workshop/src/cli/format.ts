// Text output for people. Finished: nothing to change in this file.
import type { Incident, WorkflowError } from '../domain/index.js';

export const USAGE: readonly string[] = [
  'Usage: opsctl incident <create|list|update> [options]',
  '',
  '  opsctl incident create --service <name> --title <text> [--severity <level>] [--assignee <name>]',
  '  opsctl incident list [--status <status>] [--service <name>]',
  '  opsctl incident update <id> [--title <text>] [--severity <level>] [--status <status>] [--assignee <name>]',
  '',
  'Options for every command:',
  '  --json          print JSON instead of text',
  '  --store <file>  incident store (default: $OPSCTL_STORE, else the opsctl-incidents.json file in your temp folder)',
  '  --help, -h      show this help',
];

/** 'INC-1001  open          critical  checkout-api   Checkout 5xx above SLO  @dana' */
export function formatIncident(incident: Incident): string {
  const owner =
    incident.assignee === undefined ? '' : `  @${incident.assignee}`;
  return [
    incident.id,
    incident.status.padEnd(12),
    incident.severity.padEnd(8),
    incident.service.padEnd(13),
    `${incident.title}${owner}`,
  ].join('  ');
}

/** The stderr message for a workflow error. The switch is exhaustive: add a kind, and this won't compile. */
export function describeError(error: WorkflowError): string {
  switch (error.kind) {
    case 'not-found':
      return `no incident with id "${error.id}"`;
    case 'invalid-transition':
      return `${error.id} is ${error.from}; status only moves forward (open → acknowledged → mitigated → resolved), so it can't become ${error.to}`;
  }
}

/** Pretty-printed JSON, one string (it may contain newlines). */
export function toJson(value: unknown): string {
  return JSON.stringify(value, null, 2);
}
