/**
 * Session 11 · Lab 10 — Validate the on-call config file by hand
 *
 * No schema library here: type predicates, `unknown`, and a Result that lists every problem with its path.
 */
import { SERVICES, type Result, type ServiceName } from './types.js';

export interface OnCallConfig {
  team: string;
  escalationMinutes: number;
  services: ServiceName[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isServiceName(value: unknown): value is ServiceName {
  return SERVICES.some((service) => service === value);
}

// TASK 3 — check each field, collect every error, and only build the config when all fields are valid.
export function parseOnCallConfig(
  input: unknown,
): Result<OnCallConfig, string[]> {
  if (!isRecord(input)) {
    return { ok: false, error: ['(root): expected an object'] };
  }
  const errors: string[] = [];

  // Done for you: the pattern to copy.
  const team = input.team;
  if (typeof team !== 'string' || team.trim() === '') {
    errors.push('team: expected a non-empty string');
  }

  // TODO 3a: escalationMinutes must be a positive whole number.
  //          Otherwise push 'escalationMinutes: expected a positive integer'.

  // TODO 3b: services must be a non-empty array ('services: expected a non-empty array').
  //          Check every item with isServiceName; for each bad item push
  //          `services[${index}]: expected one of ${SERVICES.join(' | ')}`.
  //          Careful: Array.isArray gives you any[]. Annotate the item as unknown.

  // TODO 3c: return the error list if there is any problem. Otherwise build the config from the
  //          checked values. (Does errors.length > 0 narrow `team`? Try it and see.)
  if (typeof team !== 'string' || errors.length > 0) {
    return { ok: false, error: errors };
  }
  void isServiceName;
  return { ok: true, value: { team, escalationMinutes: 0, services: [] } };
}
