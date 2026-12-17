/**
 * Session 12 · Mini challenge, task 1 — argv strings → a typed Invocation
 *
 * readArgs (finished) does the Node part: node:util parseArgs with typed options.
 * parseCommandLine turns its strings into one member of the Command union, or a usage error.
 * The help, noun and create branches are finished. You write the list and update cases (TODO 1b, 1c).
 */
import { parseArgs } from 'node:util';

// TODO 1b/1c: you'll also need validateFilter and validateUpdate from the domain (quick fix: Ctrl+. / Cmd+.).
import { validateCreate, type Result } from '../domain/index.js';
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

    // TODO 1b — list: like create, but no other fields than the filters: validate them with validateFilter.
    //           'incident list INC-1001' is a usage error too: unexpected argument "INC-1001".
    case 'list':
      return { ok: false, error: 'TODO 1b: incident list is not parsed yet' };

    // TODO 1c — update: the id is required. Without one, the error starts with 'update needs an incident id'.
    //           Then validateUpdate(fields) checks the changes (it also rejects "nothing to change").
    case 'update':
      return { ok: false, error: 'TODO 1c: incident update is not parsed yet' };

    case undefined:
      return { ok: false, error: 'missing action: create, list or update' };
    default:
      return { ok: false, error: `unknown action "${action}"` };
  }
}
