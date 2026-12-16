export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export interface MonitorTarget {
  readonly name: string;
  readonly url: string;
  readonly intervalSeconds: number;
  readonly timeoutMs: number;
}

export interface MonitorConfig {
  readonly targets: readonly MonitorTarget[];
}

/**
 * Validate a parsed JSON monitoring config. Collect ALL errors, in target order.
 * Error messages (the tests pin them exactly):
 *   'config: expected an object'                       input is not a plain object
 *   'targets: expected an array'                       targets missing or not an array
 *   'targets: expected at least one target'            targets is []
 *   'targets[i]: expected an object'                   one target is not an object
 *   'targets[i].name: expected a non-empty string'
 *   'targets[i].name: duplicate name "<name>"'         a name used by an earlier target
 *   'targets[i].url: expected an http(s) URL'          must parse with new URL(), http: or https:
 *   'targets[i].intervalSeconds: expected a positive integer'
 *   'targets[i].timeoutMs: expected a positive integer'
 *   'targets[i].timeoutMs: must be less than intervalSeconds * 1000'
 * On success return only the four known fields of each target.
 */
export function parseMonitorConfig(
  input: unknown,
): Result<MonitorConfig, string[]> {
  // TODO: Replace this. It trusts the input without checking anything.
  const config = input as MonitorConfig;
  return { ok: true, value: { targets: config?.targets ?? [] } };
}
