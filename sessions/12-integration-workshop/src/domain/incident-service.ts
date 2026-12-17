/**
 * Session 12 · Mini challenge, task 2 — the incident operations
 *
 * The service is the domain's workflow. It talks to storage and time only through the ports,
 * so the CLI, the tests and code-along 2 can all reuse it with different adapters.
 * The methods below are stubs: they compile, but they're wrong. Replace each body.
 */
import type { Clock, IncidentRepository } from './ports.js';
// TODO 2: you'll also need nextIncidentId and canTransition from ./types.js.
import type {
  CreateIncident,
  Incident,
  IncidentFilter,
  Result,
  UpdateIncident,
  WorkflowError,
} from './types.js';

export class IncidentService {
  constructor(
    private readonly repository: IncidentRepository,
    private readonly clock: Clock,
  ) {}

  // TODO 2a — create: build the full Incident and save it.
  //   id: nextIncidentId(the incidents already in the repository) · status: 'open'
  //   openedAt and updatedAt: this.clock.now().toISOString() · severity: input.severity ?? 'major' · tags: input.tags ?? []
  async create(input: CreateIncident): Promise<Incident> {
    return {
      ...input,
      id: 'INC-0000',
      severity: 'minor',
      status: 'open',
      openedAt: '',
      updatedAt: '',
      tags: [],
    };
  }

  // TODO 2b — list: keep the incidents that match every filter field that is set (undefined means "any").
  //   Keep the repository's order.
  async list(filter: IncidentFilter = {}): Promise<readonly Incident[]> {
    void filter;
    return [];
  }

  // TODO 2c — update:
  //   unknown id                          → { ok: false, error: { kind: 'not-found', id } }
  //   changes.status set, and !canTransition(current.status, changes.status)
  //                                       → { ok: false, error: { kind: 'invalid-transition', id, from, to } }
  //   otherwise: { ...current, ...changes, updatedAt: now }, save it, return { ok: true, value: updated }
  //   Nothing is saved when there's an error.
  async update(
    id: string,
    changes: UpdateIncident,
  ): Promise<Result<Incident, WorkflowError>> {
    void changes;
    return { ok: false, error: { kind: 'not-found', id } };
  }
}
