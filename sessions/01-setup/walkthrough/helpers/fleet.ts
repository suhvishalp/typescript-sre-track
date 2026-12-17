// Fleet data for code-along 4. You don't edit this file; you explore it with the editor.

/** A service in the on-call fleet. */
export interface Service {
  /** Unique name, as it appears in logs and dashboards. */
  name: string;
  /** Owning team. Pages go to this team's on-call rotation. */
  team: string;
  /** p95 latency objective, in milliseconds. */
  sloMs: number;
}

/** The services we are on call for. Read-only: code can look but not change. */
export const fleet: readonly Service[] = [
  { name: 'checkout-api', team: 'payments-core', sloMs: 300 },
  { name: 'inventory-api', team: 'catalogue', sloMs: 300 },
  { name: 'payments-api', team: 'payments-core', sloMs: 250 },
];

/** Format milliseconds for people: 950 → "950 ms", 1500 → "1.5 s". */
export function formatMs(ms: number): string {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}
