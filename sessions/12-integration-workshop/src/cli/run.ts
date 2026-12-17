/**
 * Session 12 · Mini challenge, task 3 — run a typed Command  (trainer's finished version)
 *
 * One case per Command kind. Each case calls the service and turns the result into output lines.
 * No console.log and no process.exitCode here: the caller prints, so this is easy to test.
 */
import type { IncidentService } from '../domain/index.js';
import type { Command, CommandOutput } from './commands.js';
import { USAGE, describeError, formatIncident, toJson } from './format.js';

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
  { service, json }: RunContext,
): Promise<CommandOutput> {
  switch (command.kind) {
    case 'help':
      return success(USAGE);

    // TODO 3a (done) — create: 'created …' or the incident as JSON.
    case 'create': {
      const incident = await service.create(command.input);
      return success(
        json ? [toJson(incident)] : [`created ${formatIncident(incident)}`],
      );
    }

    // TODO 3b (done) — list: one line per incident, 'no incidents' when empty, or a JSON array.
    case 'list': {
      const incidents = await service.list(command.filter);
      if (json) return success([toJson(incidents)]);
      return success(
        incidents.length === 0
          ? ['no incidents']
          : incidents.map(formatIncident),
      );
    }

    // TODO 3c (done) — update: a WorkflowError becomes exit code 1 and a message on stderr.
    case 'update': {
      const result = await service.update(command.id, command.changes);
      if (!result.ok) return failure(describeError(result.error));
      return success(
        json
          ? [toJson(result.value)]
          : [`updated ${formatIncident(result.value)}`],
      );
    }

    default: {
      // Exhaustiveness check (Session 04): if a new Command kind is added, this line stops compiling.
      const unreachable: never = command;
      return unreachable;
    }
  }
}
