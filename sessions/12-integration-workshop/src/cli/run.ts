/**
 * Session 12 · Mini challenge, task 3 — run a typed Command
 *
 * One case per Command kind. Each case calls the service and turns the result into output lines.
 * No console.log and no process.exitCode here: the caller prints, so this is easy to test.
 * The help case is finished. You write create, list and update (TODO 3a–3c).
 */
import type { IncidentService } from '../domain/index.js';
import type { Command, CommandOutput } from './commands.js';
// TODO 3: format.ts also has formatIncident, describeError and toJson. Import what you use.
import { USAGE } from './format.js';

export interface RunContext {
  service: IncidentService;
  json: boolean;
}

/** Exit code 0 and these lines on stdout. */
function success(stdout: readonly string[]): CommandOutput {
  return { exitCode: 0, stdout, stderr: [] };
}

/** Exit code 1 and one message on stderr. */
function failure(message: string): CommandOutput {
  return { exitCode: 1, stdout: [], stderr: [`opsctl: ${message}`] };
}

export async function runCommand(
  command: Command,
  context: RunContext,
): Promise<CommandOutput> {
  void context; // TODO 3: delete this line once you use context.service and context.json.
  switch (command.kind) {
    case 'help':
      return success(USAGE);

    // TODO 3a — create: call the service. Text: one line, 'created ' + formatIncident(incident).
    //           With json: one string, toJson(incident).
    case 'create':
      return failure('TODO 3a: create is not wired up yet');

    // TODO 3b — list: one formatIncident line per incident, or the single line 'no incidents'.
    //           With json: toJson(the array), even when it's empty.
    case 'list':
      return failure('TODO 3b: list is not wired up yet');

    // TODO 3c — update: on success 'updated ' + formatIncident(…) (or JSON).
    //           On a WorkflowError: failure(describeError(error)), which means exit code 1.
    case 'update':
      return failure('TODO 3c: update is not wired up yet');

    default: {
      // Exhaustiveness check (Session 04): if a new Command kind is added, this line stops compiling.
      const unreachable: never = command;
      return unreachable;
    }
  }
}
