// The library's shared types. Types only, so this module disappears from the emitted JavaScript,
// and every other module imports from it with `import type`.

export type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
export type Severity = 'critical' | 'major' | 'minor';

export interface Alert {
  service: ServiceName;
  severity: Severity;
  message: string;
  incidentId?: string;
}

export interface ServiceLatency {
  name: ServiceName;
  samples: readonly number[];
}
