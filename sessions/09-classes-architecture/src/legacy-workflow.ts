// LEGACY CODE: the "before" picture. Don't edit this file; refactor away from it.
//
// One function does everything: it stores incidents in a module-level Map, reads the wall
// clock, pages by writing to the console, applies the workflow rules, and reports errors as
// strings. It works, but it can't be tested without real time, real console output, and state
// that leaks from one call (and one test) to the next.
import type { Incident, ServiceName, Severity } from './types.js';

const incidents = new Map<string, Incident>();
let lastId = 1000;

export type LegacyCommand =
  | {
      action: 'open';
      service: ServiceName;
      title: string;
      severity: Severity;
      tags?: string[];
    }
  | { action: 'ack'; id: string; assignee: string }
  | { action: 'resolve'; id: string };

export function handleCommand(command: LegacyCommand): string {
  const now = new Date().toISOString();

  if (command.action === 'open') {
    lastId += 1;
    const incident: Incident = {
      id: `INC-${lastId}`,
      service: command.service,
      title: command.title,
      severity: command.severity,
      status: 'open',
      openedAt: now,
      updatedAt: now,
      tags: command.tags ?? [],
    };
    incidents.set(incident.id, incident);
    if (incident.severity === 'critical') {
      console.log(
        `PAGE ${incident.service} [${incident.severity}] ${incident.id} ${incident.title}`,
      );
    }
    return `opened ${incident.id}`;
  }

  const incident = incidents.get(command.id);
  if (incident === undefined) return `error: ${command.id} not found`;

  if (command.action === 'ack') {
    if (incident.status !== 'open') {
      return `error: cannot acknowledge ${incident.id} (status ${incident.status})`;
    }
    incident.status = 'acknowledged';
    incident.assignee = command.assignee;
    incident.updatedAt = now;
    return `acknowledged ${incident.id} by ${command.assignee}`;
  }

  if (incident.status === 'resolved') {
    return `error: cannot resolve ${incident.id} (status resolved)`;
  }
  incident.status = 'resolved';
  incident.updatedAt = now;
  return `resolved ${incident.id}`;
}
