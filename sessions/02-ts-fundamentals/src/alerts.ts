export const LATENCY_TARGET_MS = 300;

export type CheckResult =
  | { kind: 'up'; service: string; latencyMs: number }
  | {
      kind: 'degraded';
      service: string;
      latencyMs: number;
      failingChecks: string[];
    }
  | { kind: 'down'; service: string; reason: string }
  | { kind: 'timeout'; service: string; timeoutMs: number };

export type Severity = 'none' | 'warning' | 'page';

export interface Alert {
  severity: Severity;
  message: string;
}

export function assertNever(value: never): never {
  throw new Error(`Unexpected check result: ${JSON.stringify(value)}`);
}

/**
 * Map a check result to an alert (the tests pin the messages exactly):
 *   up, latency < 300   → none     'checkout-api is up (123 ms)'
 *   up, latency >= 300  → warning  'checkout-api is slow: 450 ms (target 300 ms)'
 *   degraded            → warning  'inventory-api is degraded: cache, db'
 *   down                → page     'payments-api is down: connection refused'
 *   timeout             → page     'payments-api timed out after 1000 ms'
 * Use a switch on result.kind with `default: return assertNever(result);`.
 */
export function alertFor(result: CheckResult): Alert {
  // TODO: Replace this. Every result is treated as fine.
  return { severity: 'none', message: `${result.service}: TODO` };
}
