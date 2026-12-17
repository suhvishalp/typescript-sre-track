// The front door of this module: code outside src/ imports from here only (see demo.ts).
//
// TODO 3 — right now this exports EVERYTHING, including the legacy code and internal helpers.
// Replace these five lines with named exports of the public API only:
//   - types:   Incident, IncidentStatus, NewIncident, Result, ServiceName, Severity, WorkflowError
//   - ports:   Clock, IncidentRepository, Notifier
//   - classes: IncidentService, InMemoryIncidentRepository, SystemClock, ConsoleNotifier
// Nothing from legacy-workflow.ts, and not formatPage. Types are re-exported with `export type { ... }`.
export * from './types.js';
export * from './ports.js';
export * from './adapters.js';
export * from './incident-service.js';
export * from './legacy-workflow.js';
