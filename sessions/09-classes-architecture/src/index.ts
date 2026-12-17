// TODO 3 (done) — the module's public API. Everything else in src/ is an internal detail.
// With verbatimModuleSyntax, types are re-exported with `export type`.
export type {
  Incident,
  IncidentStatus,
  NewIncident,
  Result,
  ServiceName,
  Severity,
  WorkflowError,
} from './types.js';
export type { Clock, IncidentRepository, Notifier } from './ports.js';
export { IncidentService } from './incident-service.js';
export {
  ConsoleNotifier,
  InMemoryIncidentRepository,
  SystemClock,
} from './adapters.js';
