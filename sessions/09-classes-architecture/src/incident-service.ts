// The application layer: the incident workflow rules, and nothing else.
// It talks to storage, time and paging only through the interfaces in ports.ts.
import type { Clock, IncidentRepository, Notifier } from './ports.js';
import type {
  Incident,
  IncidentStatus,
  NewIncident,
  Result,
  WorkflowError,
} from './types.js';

export class IncidentService {
  // TODO 2a (done) — dependencies arrive through the constructor, typed by their interfaces.
  constructor(
    private readonly repo: IncidentRepository,
    private readonly clock: Clock,
    private readonly notifier: Notifier,
  ) {}

  // TODO 2b (done) — open: build, save, page critical incidents only.
  open(input: NewIncident): Incident {
    const now = this.clock.now().toISOString();
    const incident: Incident = {
      id: this.repo.nextId(),
      service: input.service,
      title: input.title,
      severity: input.severity,
      status: 'open',
      openedAt: now,
      updatedAt: now,
      tags: input.tags ?? [],
    };
    this.repo.save(incident);
    if (incident.severity === 'critical') this.notifier.page(incident);
    return incident;
  }

  // TODO 2c (done) — acknowledge: only an open incident; record who took it.
  acknowledge(id: string, assignee: string): Result<Incident, WorkflowError> {
    const found = this.repo.findById(id);
    if (found === undefined) {
      return { ok: false, error: { kind: 'not-found', id } };
    }
    if (found.status !== 'open') {
      return invalid(id, found.status, 'acknowledged');
    }
    return this.update({ ...found, status: 'acknowledged', assignee });
  }

  // TODO 2d (done) — resolve: anything except an already-resolved incident.
  resolve(id: string): Result<Incident, WorkflowError> {
    const found = this.repo.findById(id);
    if (found === undefined) {
      return { ok: false, error: { kind: 'not-found', id } };
    }
    if (found.status === 'resolved') return invalid(id, 'resolved', 'resolved');
    return this.update({ ...found, status: 'resolved' });
  }

  /** Stamp, save and return an updated copy. The stored object is replaced, never mutated. */
  private update(incident: Incident): Result<Incident, WorkflowError> {
    const updated = { ...incident, updatedAt: this.clock.now().toISOString() };
    this.repo.save(updated);
    return { ok: true, value: updated };
  }
}

function invalid(
  id: string,
  from: IncidentStatus,
  to: IncidentStatus,
): Result<Incident, WorkflowError> {
  return { ok: false, error: { kind: 'invalid-transition', id, from, to } };
}
