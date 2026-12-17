/**
 * Session 11 · Lab 10 — Shared types for the lab (finished; nothing to do here)
 */
export type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
export type Severity = 'critical' | 'major' | 'minor';

export const SERVICES: readonly ServiceName[] = [
  'checkout-api',
  'inventory-api',
  'payments-api',
];

/** Either the value, or the reason there is no value. Check `ok` before you read either. */
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
