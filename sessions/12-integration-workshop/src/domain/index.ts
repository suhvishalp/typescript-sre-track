// The domain module's public API. Adapters, the CLI and the tests import from here.
// Anything not listed here (for example describeIssue in validation.ts) is internal.
// With verbatimModuleSyntax, types are re-exported with `export type`.
export type {
  CreateIncident,
  Incident,
  IncidentFilter,
  IncidentStatus,
  Result,
  ServiceName,
  Severity,
  UpdateIncident,
  WorkflowError,
} from './types.js';
export {
  SERVICES,
  SEVERITIES,
  STATUSES,
  canTransition,
  nextIncidentId,
} from './types.js';
export type { Clock, IncidentRepository, Repository } from './ports.js';
export {
  validateCreate,
  validateFilter,
  validateStoredIncidents,
  validateUpdate,
} from './validation.js';
export { IncidentService } from './incident-service.js';
