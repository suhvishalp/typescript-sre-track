// The application layer: the incident workflow rules, and nothing else.
// It must talk to storage, time and paging only through the interfaces in ports.ts.
// The rules to keep are in legacy-workflow.ts: port them here, one method at a time.
import type { Clock, IncidentRepository, Notifier } from './ports.js';
import type { Incident, NewIncident, Result, WorkflowError } from './types.js';

export class IncidentService {
  // TODO 2a — make the three parameters `private readonly` parameter properties named
  //           repo, clock and notifier (keep their interface types), and delete the `void` line.
  constructor(repo: IncidentRepository, clock: Clock, notifier: Notifier) {
    void [repo, clock, notifier];
  }

  // TODO 2b — open(input):
  //   - build an Incident: id from this.repo.nextId(), status 'open', openedAt and updatedAt both
  //     this.clock.now().toISOString(), tags input.tags ?? []
  //   - save it with this.repo.save(...)
  //   - page it with this.notifier.page(...) ONLY if its severity is 'critical'
  //   - return it
  open(input: NewIncident): Incident {
    throw new Error(`TODO 2b: open ${input.title}`);
  }

  // TODO 2c — acknowledge(id, assignee):
  //   - unknown id                → { ok: false, error: { kind: 'not-found', id } }
  //   - status is not 'open'      → { ok: false, error: { kind: 'invalid-transition', id, from: <status>, to: 'acknowledged' } }
  //   - otherwise save a copy with status 'acknowledged', the assignee and a new updatedAt,
  //     and return { ok: true, value: <the copy> }
  acknowledge(id: string, assignee: string): Result<Incident, WorkflowError> {
    throw new Error(`TODO 2c: acknowledge ${id} ${assignee}`);
  }

  // TODO 2d — resolve(id):
  //   - unknown id                → not-found, as above
  //   - status is already 'resolved' → invalid-transition from 'resolved' to 'resolved'
  //   - otherwise save a copy with status 'resolved' and a new updatedAt, and return it as ok
  resolve(id: string): Result<Incident, WorkflowError> {
    throw new Error(`TODO 2d: resolve ${id}`);
  }
}
