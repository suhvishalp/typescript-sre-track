// The composition root: the only place that knows every concrete class. Finished.
// argv + env in, CommandOutput out. opsctl.ts prints the output; demo.ts and tests can call main() directly.
import { clockFromEnv } from '../adapters/clock.js';
import {
  JsonFileIncidentRepository,
  StoreError,
  resolveStorePath,
} from '../adapters/json-file-repository.js';
import { IncidentService } from '../domain/index.js';
import type { CommandOutput } from './commands.js';
import { parseCommandLine } from './parse.js';
import { runCommand } from './run.js';

export async function main(
  argv: readonly string[],
  env: NodeJS.ProcessEnv,
): Promise<CommandOutput> {
  const parsed = parseCommandLine(argv);
  if (!parsed.ok) {
    return {
      exitCode: 2,
      stdout: [],
      stderr: [`opsctl: ${parsed.error}`, 'Run "opsctl help" for usage.'],
    };
  }
  const { command, options } = parsed.value;
  try {
    const repository = new JsonFileIncidentRepository(
      resolveStorePath(options.store, env),
    );
    const service = new IncidentService(repository, clockFromEnv(env));
    return await runCommand(command, { service, json: options.json });
  } catch (error) {
    // Expected failures (a damaged store, a bad OPSCTL_NOW) get one clear line; anything else is a bug.
    if (error instanceof StoreError || error instanceof RangeError) {
      return { exitCode: 1, stdout: [], stderr: [`opsctl: ${error.message}`] };
    }
    throw error;
  }
}
