/**
 * Session 12 · Mini challenge, task 1 — argv strings → a typed Invocation  (trainer's finished version)
 *
 * readArgs (finished) does the Node part: node:util parseArgs with typed options.
 * parseCommandLine turns its strings into one member of the Command union, or a usage error.
 */
import { parseArgs } from 'node:util';

import {
  validateCreate,
  validateFilter,
  validateUpdate,
  type Result,
} from '../domain/index.js';
import type { GlobalOptions, Invocation } from './commands.js';

/** Finished. parseArgs infers the type of `values` from the options object: hover it. */
export function readArgs(argv: readonly string[]) {
  try {
    const { values, positionals } = parseArgs({
      args: [...argv],
      allowPositionals: true,
      options: {
        service: { type: 'string' },
        title: { type: 'string' },
        severity: { type: 'string' },
        status: { type: 'string' },
        assignee: { type: 'string' },
        store: { type: 'string' },
        json: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
    });
    return { ok: true as const, values, positionals };
  } catch (error) {
    // parseArgs throws on an unknown option or a missing value, e.g. "--service" with nothing after it.
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/** Usage error for a validator's messages: 'severity: expected one of …; title: required'. */
function invalid(messages: readonly string[]): Result<never, string> {
  return { ok: false, error: messages.join('; ') };
}

export function parseCommandLine(
  argv: readonly string[],
): Result<Invocation, string> {
  const args = readArgs(argv);
  if (!args.ok) return args;

  // Global options are taken out; `fields` keeps only the flags that were actually given.
  const { store, json, help, ...fields } = args.values;
  const options: GlobalOptions = { json, store };
  const [noun, action, id, ...extra] = args.positionals;

  if (help || noun === undefined || noun === 'help') {
    return { ok: true, value: { command: { kind: 'help' }, options } };
  }
  if (noun !== 'incident') {
    return { ok: false, error: `unknown command "${noun}"` };
  }
  if (extra.length > 0) {
    return { ok: false, error: `unexpected argument "${extra[0]}"` };
  }

  switch (action) {
    // TODO 1a (done for you, as a model) — create: no id allowed; the validator checks the fields.
    case 'create': {
      if (id !== undefined) {
        return { ok: false, error: `unexpected argument "${id}"` };
      }
      const input = validateCreate(fields);
      if (!input.ok) return invalid(input.error);
      return {
        ok: true,
        value: { command: { kind: 'create', input: input.value }, options },
      };
    }

    // TODO 1b (done) — list: like create, with validateFilter.
    case 'list': {
      if (id !== undefined) {
        return { ok: false, error: `unexpected argument "${id}"` };
      }
      const filter = validateFilter(fields);
      if (!filter.ok) return invalid(filter.error);
      return {
        ok: true,
        value: { command: { kind: 'list', filter: filter.value }, options },
      };
    }

    // TODO 1c (done) — update: the id is required; validateUpdate checks the changes.
    case 'update': {
      if (id === undefined) {
        return {
          ok: false,
          error:
            'update needs an incident id, e.g. opsctl incident update INC-1001 --status acknowledged',
        };
      }
      const changes = validateUpdate(fields);
      if (!changes.ok) return invalid(changes.error);
      return {
        ok: true,
        value: {
          command: { kind: 'update', id, changes: changes.value },
          options,
        },
      };
    }

    case undefined:
      return { ok: false, error: 'missing action: create, list or update' };
    default:
      return { ok: false, error: `unknown action "${action}"` };
  }
}
