// "Adapters": concrete classes that implement the ports in ports.ts.
import type { Clock, IncidentRepository, Notifier } from './ports.js';
import type { Incident } from './types.js';

// TODO 1 (done) — an in-memory repository. Storage is a private detail of this class.
export class InMemoryIncidentRepository implements IncidentRepository {
  private readonly incidents = new Map<string, Incident>();
  private lastId = 1000;

  nextId(): string {
    this.lastId += 1;
    return `INC-${this.lastId}`;
  }

  findById(id: string): Incident | undefined {
    return this.incidents.get(id);
  }

  list(): readonly Incident[] {
    return [...this.incidents.values()];
  }

  save(incident: Incident): void {
    this.incidents.set(incident.id, incident);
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
