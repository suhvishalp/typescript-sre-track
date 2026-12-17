// "Adapters": concrete classes that implement the ports in ports.ts.
// TODO 1a — add IncidentRepository to this import.
import type { Clock, Notifier } from './ports.js';
import type { Incident } from './types.js';

// TODO 1 — turn this stub into a real in-memory repository. Read the IncidentRepository
// interface in ports.ts first: this class must provide exactly those four methods.
//   a. declare that the class `implements IncidentRepository`
//   b. keep the incidents in a `private readonly` Map<string, Incident>, and the last id handed
//      out in a `private` counter that starts at 1000 (see `lastId` in legacy-workflow.ts)
//   c. nextId():   add 1 to the counter and return `INC-${counter}`  → 'INC-1001', 'INC-1002', ...
//      findById(): the stored incident, or undefined
//      save():     store the incident under its id (saving the same id again replaces it)
//      list():     every stored incident, in the order first saved (a Map keeps that order)
export class InMemoryIncidentRepository {
  nextId(): string {
    throw new Error('TODO 1: nextId');
  }

  findById(id: string): Incident | undefined {
    throw new Error(`TODO 1: findById ${id}`);
  }

  list(): readonly Incident[] {
    throw new Error('TODO 1: list');
  }

  save(incident: Incident): void {
    throw new Error(`TODO 1: save ${incident.id}`);
  }
}

/** The real clock, for production wiring. Tests use a fixed clock instead. */
export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}

/** One line per page, e.g. 'PAGE checkout-api [critical] INC-1001 Checkout 5xx above SLO'. */
export function formatPage(incident: Readonly<Incident>): string {
  return `PAGE ${incident.service} [${incident.severity}] ${incident.id} ${incident.title}`;
}

/** Shared formatting for notifiers that write text lines; subclasses decide where the line goes. */
export abstract class LineNotifier implements Notifier {
  page(incident: Readonly<Incident>): void {
    this.write(formatPage(incident));
  }

  protected abstract write(line: string): void;
}

export class ConsoleNotifier extends LineNotifier {
  protected write(line: string): void {
    console.log(line);
  }
}
