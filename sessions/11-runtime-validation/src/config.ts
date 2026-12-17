/**
 * Session 11 · Lab 10 — Validate the on-call config file by hand  (trainer's finished version)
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

  const team = input.team;
  if (typeof team !== 'string' || team.trim() === '') {
    errors.push('team: expected a non-empty string');
  }

  const minutes = input.escalationMinutes;
  if (
    typeof minutes !== 'number' ||
    !Number.isInteger(minutes) ||
    minutes <= 0
  ) {
    errors.push('escalationMinutes: expected a positive integer');
  }

  const services: ServiceName[] = [];
  const list = input.services;
  if (!Array.isArray(list) || list.length === 0) {
    errors.push('services: expected a non-empty array');
  } else {
    list.forEach((item: unknown, index) => {
      if (isServiceName(item)) services.push(item);
      else {
        errors.push(
          `services[${index}]: expected one of ${SERVICES.join(' | ')}`,
        );
      }
    });
  }

  if (
    errors.length > 0 ||
    typeof team !== 'string' ||
    typeof minutes !== 'number'
  ) {
    return { ok: false, error: errors };
  }
  return { ok: true, value: { team, escalationMinutes: minutes, services } };
}

// EXTRA — at the edge of the program, turn a failed Result into one error, keeping the original as `cause`.
export class ConfigError extends Error {
  readonly issues: readonly string[];

  constructor(
    message: string,
    issues: readonly string[],
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'ConfigError';
    this.issues = issues;
  }
}

export function loadOnCallConfig(text: string, source: string): OnCallConfig {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new ConfigError(`${source}: not valid JSON`, [], { cause: error });
  }
  const result = parseOnCallConfig(raw);
  if (!result.ok) {
    throw new ConfigError(`${source}: invalid on-call config`, result.error);
  }
  return result.value;
}
