/**
 * Session 12 · Mini challenge, task 2 — the incident operations  (trainer's finished version)
 *
 * The service is the domain's workflow. It talks to storage and time only through the ports,
 * so the CLI, the tests and code-along 2 can all reuse it with different adapters.
 */
import type { Clock, IncidentRepository } from './ports.js';
import {
  canTransition,
  nextIncidentId,
  type CreateIncident,
  type Incident,
  type IncidentFilter,
  type Result,
  type UpdateIncident,
  type WorkflowError,
} from './types.js';

export class IncidentService {
  constructor(
    private readonly repository: IncidentRepository,
    private readonly clock: Clock,
  ) {}

  // TODO 2a (done) — create: the service sets id, status and both timestamps.
  async create(input: CreateIncident): Promise<Incident> {
    const existing = await this.repository.list();
    const now = this.clock.now().toISOString();
    const incident: Incident = {
      ...input,
      id: nextIncidentId(existing),
      severity: input.severity ?? 'major',
      status: 'open',
      openedAt: now,
      updatedAt: now,
      tags: input.tags ?? [],
    };
    await this.repository.save(incident);
    return incident;
  }

  // TODO 2b (done) — list: keep the incidents that match every filter that is set.
  async list(filter: IncidentFilter = {}): Promise<readonly Incident[]> {
    const all = await this.repository.list();
    return all.filter(
      (incident) =>
        (filter.status === undefined || incident.status === filter.status) &&
        (filter.service === undefined || incident.service === filter.service),
    );
  }

  // TODO 2c (done) — update: unknown id and backwards status are typed errors; nothing is saved then.
  async update(
    id: string,
    changes: UpdateIncident,
  ): Promise<Result<Incident, WorkflowError>> {
    const current = await this.repository.findById(id);
    if (current === undefined) {
      return { ok: false, error: { kind: 'not-found', id } };
    }
    if (
      changes.status !== undefined &&
      !canTransition(current.status, changes.status)
    ) {
      return {
        ok: false,
        error: {
          kind: 'invalid-transition',
          id,
          from: current.status,
          to: changes.status,
        },
      };
    }
    const updated: Incident = {
      ...current,
      ...changes,
      updatedAt: this.clock.now().toISOString(),
    };
    await this.repository.save(updated);
    return { ok: true, value: updated };
  }
}
